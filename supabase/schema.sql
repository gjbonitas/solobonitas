-- GJ Joli · esquema completo. Ejecutar UNA vez en Supabase → SQL Editor.
create extension if not exists pgcrypto;

-- ───────── Tablas ─────────
create table branches (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  city text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table settings (
  key text primary key,
  value text not null default '',
  label text,
  sort int not null default 0
);

create table products (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references branches(id),
  slug text not null,
  name text not null,
  description text not null default '',
  color text not null default '',
  price numeric(10,2) not null default 0,
  cost numeric(10,2) not null default 0,
  discount_percent numeric(5,2) not null default 0 check (discount_percent between 0 and 100),
  stock int not null default 0 check (stock >= 0),
  images text[] not null default '{}',
  frames text[] not null default '{}',
  video_url text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (branch_id, slug)
);

create table stock_movements (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references branches(id),
  product_id uuid not null references products(id) on delete cascade,
  kind text not null check (kind in ('in','out')),
  qty int not null check (qty > 0),
  unit_cost numeric(10,2),
  reason text,
  order_id uuid,
  created_at timestamptz not null default now()
);

create table zones (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references branches(id),
  name text not null,
  address text not null default '',
  lat double precision not null,
  lng double precision not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table zone_slots (
  id uuid primary key default gen_random_uuid(),
  zone_id uuid not null references zones(id) on delete cascade,
  weekday smallint not null check (weekday between 0 and 6), -- 0 = domingo
  start_time time not null,
  end_time time not null,
  active boolean not null default true
);

create table shipping_regions (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references branches(id),
  name text not null,
  price numeric(10,2) not null default 0,
  active boolean not null default true
);

create table coupons (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  percent numeric(5,2) not null check (percent between 1 and 100),
  active boolean not null default true
);

create or replace function gen_ref() returns text language plpgsql as $$
declare chars text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; r text; i int;
begin
  loop
    r := 'GJ-';
    for i in 1..6 loop r := r || substr(chars, 1 + floor(random() * length(chars))::int, 1); end loop;
    exit when not exists (select 1 from orders where ref = r);
  end loop;
  return r;
end $$;

create table orders (
  id uuid primary key default gen_random_uuid(),
  ref text unique not null default gen_ref(),
  branch_id uuid not null references branches(id),
  customer_name text not null,
  phone text not null,
  delivery_type text not null check (delivery_type in ('zone','shipping')),
  zone_id uuid references zones(id),
  slot_id uuid references zone_slots(id),
  delivery_date date,
  delivery_time time,
  region_id uuid references shipping_regions(id),
  region_name text,
  address text,
  tracking text,
  subtotal numeric(10,2) not null,
  discount numeric(10,2) not null default 0,
  coupon text,
  shipping_cost numeric(10,2) not null default 0,
  total numeric(10,2) not null,
  payment_method text not null check (payment_method in ('transfer','cash')),
  payment_status text not null default 'pending' check (payment_status in ('pending','proof','paid')),
  proof_url text,
  status text not null default 'new' check (status in ('new','confirmed','shipped','delivered','cancelled')),
  arrival_hold boolean not null default false,
  paid_at timestamptz,
  notes text,
  created_at timestamptz not null default now()
);

create table order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  product_id uuid references products(id),
  name text not null,
  qty int not null check (qty > 0),
  price numeric(10,2) not null,
  cost numeric(10,2) not null default 0
);

create table expenses (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references branches(id),
  concept text not null,
  category text not null default 'Otros',
  amount numeric(10,2) not null check (amount > 0),
  spent_on date not null default current_date,
  created_at timestamptz not null default now()
);

create table capital_movements (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references branches(id),
  kind text not null check (kind in ('in','out')),
  concept text not null,
  amount numeric(10,2) not null check (amount > 0),
  moved_on date not null default current_date,
  created_at timestamptz not null default now()
);

create index on products (branch_id, active);
create index on orders (branch_id, created_at desc);
create index on stock_movements (product_id);

-- ───────── Stock: cada movimiento actualiza products.stock (y costo promedio en altas) ─────────
create or replace function apply_stock_movement() returns trigger language plpgsql as $$
begin
  if new.kind = 'in' then
    update products set
      cost = case when new.unit_cost is not null and (stock + new.qty) > 0
                  then round(((stock * cost) + (new.qty * new.unit_cost)) / (stock + new.qty), 2)
                  else cost end,
      stock = stock + new.qty
    where id = new.product_id;
  else
    update products set stock = stock - new.qty where id = new.product_id;
  end if;
  return new;
end $$;
create trigger trg_stock_movement after insert on stock_movements
  for each row execute function apply_stock_movement();

-- ───────── Funciones públicas (clientes sin cuenta) ─────────
create or replace function validate_coupon(p_code text) returns numeric
language sql security definer set search_path = public as $$
  select percent from coupons where code = upper(trim(p_code)) and active limit 1
$$;

create or replace function create_order(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_branch uuid := (p->>'branch_id')::uuid;
  v_type text := p->>'delivery_type';
  v_pay text := coalesce(p->>'payment_method', 'transfer');
  v_today date := (now() at time zone 'America/Mexico_City')::date;
  v_coupon text := upper(nullif(trim(coalesce(p->>'coupon', '')), ''));
  v_sub numeric := 0; v_disc numeric := 0; v_pct numeric; v_ship numeric := 0;
  v_items jsonb := '[]'::jsonb; v_date date;
  it jsonb; pr products; v_qty int; v_unit numeric;
  v_zone zones; v_slot zone_slots; v_region shipping_regions;
  v_oid uuid := gen_random_uuid(); v_ref text; v_total numeric;
begin
  if coalesce(trim(p->>'customer_name'), '') = '' or coalesce(trim(p->>'phone'), '') = '' then
    raise exception 'Escribe tu nombre y tu WhatsApp.';
  end if;
  if jsonb_array_length(coalesce(p->'items', '[]'::jsonb)) = 0 then
    raise exception 'Tu carrito está vacío.';
  end if;

  for it in select * from jsonb_array_elements(p->'items') loop
    v_qty := greatest((it->>'qty')::int, 1);
    select * into pr from products
      where id = (it->>'product_id')::uuid and branch_id = v_branch and active for update;
    if not found then raise exception 'Una de las bolsas ya no está disponible.'; end if;
    if pr.stock < v_qty then raise exception 'Sin existencias suficientes de %.', pr.name; end if;
    v_unit := round(pr.price * (1 - pr.discount_percent / 100), 2);
    v_sub := v_sub + v_unit * v_qty;
    v_items := v_items || jsonb_build_object('product_id', pr.id, 'name', pr.name, 'qty', v_qty, 'price', v_unit, 'cost', pr.cost);
  end loop;

  if v_coupon is not null then
    select percent into v_pct from coupons where code = v_coupon and active;
    if not found then raise exception 'El cupón no es válido.'; end if;
    v_disc := round(v_sub * v_pct / 100, 2);
  end if;

  if v_type = 'zone' then
    select * into v_zone from zones where id = (p->>'zone_id')::uuid and branch_id = v_branch and active;
    if not found then raise exception 'Ese punto de entrega ya no está disponible.'; end if;
    select * into v_slot from zone_slots where id = (p->>'slot_id')::uuid and zone_id = v_zone.id and active;
    if not found then raise exception 'Ese horario ya no está disponible.'; end if;
    v_date := (p->>'delivery_date')::date;
    if v_date < v_today or extract(dow from v_date)::int <> v_slot.weekday then
      raise exception 'La fecha elegida no corresponde a ese horario.';
    end if;
    if v_pay not in ('transfer', 'cash') then v_pay := 'transfer'; end if;
  elsif v_type = 'shipping' then
    select * into v_region from shipping_regions where id = (p->>'region_id')::uuid and branch_id = v_branch and active;
    if not found then raise exception 'Elige una región de envío.'; end if;
    if coalesce(trim(p->>'address'), '') = '' then raise exception 'Escribe tu dirección de envío.'; end if;
    v_ship := v_region.price;
    v_pay := 'transfer'; -- paquetería: pago por adelantado
  else
    raise exception 'Elige cómo quieres recibir tu pedido.';
  end if;

  v_total := v_sub - v_disc + v_ship;

  insert into orders (id, branch_id, customer_name, phone, delivery_type, zone_id, slot_id, delivery_date, delivery_time,
                      region_id, region_name, address, subtotal, discount, coupon, shipping_cost, total, payment_method)
  values (v_oid, v_branch, trim(p->>'customer_name'), trim(p->>'phone'), v_type, v_zone.id, v_slot.id, v_date, v_slot.start_time,
          v_region.id, v_region.name, nullif(trim(coalesce(p->>'address', '')), ''), v_sub, v_disc, v_coupon, v_ship, v_total, v_pay)
  returning ref into v_ref;

  insert into order_items (order_id, product_id, name, qty, price, cost)
  select v_oid, (x->>'product_id')::uuid, x->>'name', (x->>'qty')::int, (x->>'price')::numeric, (x->>'cost')::numeric
  from jsonb_array_elements(v_items) x;

  insert into stock_movements (branch_id, product_id, kind, qty, reason, order_id)
  select v_branch, (x->>'product_id')::uuid, 'out', (x->>'qty')::int, 'Pedido ' || v_ref, v_oid
  from jsonb_array_elements(v_items) x;

  return jsonb_build_object('ref', v_ref, 'total', v_total);
end $$;

create or replace function get_order(p_ref text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare o orders;
begin
  select * into o from orders where ref = upper(trim(p_ref));
  if not found then return null; end if;
  return jsonb_build_object(
    'ref', o.ref, 'customer_name', o.customer_name, 'status', o.status,
    'payment_method', o.payment_method, 'payment_status', o.payment_status,
    'delivery_type', o.delivery_type, 'delivery_date', o.delivery_date, 'delivery_time', o.delivery_time,
    'delivery_at', case when o.delivery_type = 'zone' and o.delivery_date is not null
                        then ((o.delivery_date + o.delivery_time) at time zone 'America/Mexico_City') end,
    'arrival_hold', o.arrival_hold, 'tracking', o.tracking, 'region_name', o.region_name,
    'subtotal', o.subtotal, 'discount', o.discount, 'shipping_cost', o.shipping_cost, 'total', o.total,
    'address', o.address, 'proof_uploaded', (o.proof_url is not null),
    'zone', (select jsonb_build_object('name', z.name, 'address', z.address, 'lat', z.lat, 'lng', z.lng)
             from zones z where z.id = o.zone_id),
    'items', (select coalesce(jsonb_agg(jsonb_build_object('name', i.name, 'qty', i.qty, 'price', i.price, 'image', p.images[1])), '[]'::jsonb)
              from order_items i left join products p on p.id = i.product_id where i.order_id = o.id)
  );
end $$;

create or replace function attach_proof(p_ref text, p_path text) returns void
language sql security definer set search_path = public as $$
  update orders set proof_url = p_path, payment_status = 'proof'
  where ref = upper(trim(p_ref)) and payment_status <> 'paid' and status <> 'cancelled'
$$;

-- Solo administradores (usuarios autenticados)
create or replace function cancel_order(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare o orders;
begin
  if auth.uid() is null then raise exception 'No autorizado'; end if;
  select * into o from orders where id = p_id for update;
  if not found or o.status in ('cancelled', 'delivered') then return; end if;
  update orders set status = 'cancelled' where id = p_id;
  insert into stock_movements (branch_id, product_id, kind, qty, reason, order_id)
  select o.branch_id, i.product_id, 'in', i.qty, 'Cancelación ' || o.ref, o.id
  from order_items i where i.order_id = o.id and i.product_id is not null;
end $$;

grant execute on function validate_coupon(text), create_order(jsonb), get_order(text), attach_proof(text, text) to anon, authenticated;
grant execute on function cancel_order(uuid) to authenticated;
revoke execute on function cancel_order(uuid) from anon, public;

-- ───────── Seguridad (RLS) ─────────
alter table branches enable row level security;
alter table settings enable row level security;
alter table products enable row level security;
alter table stock_movements enable row level security;
alter table zones enable row level security;
alter table zone_slots enable row level security;
alter table shipping_regions enable row level security;
alter table coupons enable row level security;
alter table orders enable row level security;
alter table order_items enable row level security;
alter table expenses enable row level security;
alter table capital_movements enable row level security;

-- Lectura pública (solo lo necesario para la tienda)
create policy "public read branches" on branches for select to anon using (active);
create policy "public read settings" on settings for select to anon using (true);
create policy "public read products" on products for select to anon using (active);
create policy "public read zones" on zones for select to anon using (active);
create policy "public read slots" on zone_slots for select to anon using (active);
create policy "public read regions" on shipping_regions for select to anon using (active);

-- Administradores: acceso total
do $$
declare t text;
begin
  foreach t in array array['branches','settings','products','stock_movements','zones','zone_slots','shipping_regions',
                           'coupons','orders','order_items','expenses','capital_movements'] loop
    execute format('create policy "admin all %1$s" on %1$I for all to authenticated using (true) with check (true)', t);
  end loop;
end $$;

-- PostgREST also requires SQL privileges; RLS continues to restrict accessible rows.
grant usage on schema public to anon, authenticated;
grant select on branches, settings, products, zones, zone_slots, shipping_regions to anon;
grant select, insert, update, delete on branches, settings, products, stock_movements, zones, zone_slots,
  shipping_regions, coupons, orders, order_items, expenses, capital_movements to authenticated;

-- ───────── Storage ─────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('products', 'products', true, 52428800, array['image/webp','image/jpeg','image/png','image/gif','video/mp4','video/webm']),
  ('proofs', 'proofs', false, 5242880, array['image/webp','image/jpeg','image/png','application/pdf'])
on conflict (id) do nothing;

create policy "products public read" on storage.objects for select using (bucket_id = 'products');
create policy "products admin write" on storage.objects for insert to authenticated with check (bucket_id = 'products');
create policy "products admin update" on storage.objects for update to authenticated using (bucket_id = 'products');
create policy "products admin delete" on storage.objects for delete to authenticated using (bucket_id = 'products');
create policy "proofs anyone upload" on storage.objects for insert to anon, authenticated with check (bucket_id = 'proofs');
create policy "proofs admin read" on storage.objects for select to authenticated using (bucket_id = 'proofs');
create policy "proofs admin delete" on storage.objects for delete to authenticated using (bucket_id = 'proofs');
