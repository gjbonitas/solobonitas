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
