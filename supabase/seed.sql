-- GJ Joli · datos iniciales. Ejecutar DESPUÉS de schema.sql. Todo es editable desde el panel admin.
insert into branches (slug, name) values ('matriz', 'GJ Joli · Matriz');

insert into settings (key, label, value, sort) values
  ('hero_title',        'Portada · título',                        'Solo para bonitas.', 1),
  ('hero_subtitle',     'Portada · subtítulo',                     'Bolsas de mano para cada estilo. Elige tu punto de entrega y recíbela en persona.', 2),
  ('whatsapp',          'WhatsApp de la tienda (solo números, con lada país)', '5210000000000', 3),
  ('bank_name',         'Transferencia · banco',                   'Tu banco', 4),
  ('bank_holder',       'Transferencia · titular',                 'Nombre del titular', 5),
  ('bank_clabe',        'Transferencia · CLABE o cuenta',          '000000000000000000', 6),
  ('phrase_order_created', 'Frase · pedido creado',                '¡Gracias por tu pedido! Guarda tu número de referencia.', 10),
  ('phrase_pending',    'Frase · pago pendiente',                  'Haz tu transferencia con tu número de referencia para apartar tu bolsa.', 11),
  ('phrase_cash',       'Frase · pago en efectivo',                'Pagas en efectivo al recibir tu bolsa. Todas tienen un lugar aquí.', 12),
  ('phrase_proof',      'Frase · comprobante recibido',            'Recibimos tu comprobante. Lo estamos revisando con cariño.', 13),
  ('phrase_paid',       'Frase · pago completo',                   'Pago completo. Eres bonita, así, sin filtros.', 14),
  ('phrase_upcoming',   'Frase · antes de la entrega',             'Nos vemos pronto en tu punto de entrega.', 15),
  ('phrase_arrival',    'Frase · ya llegamos (se muestra a la hora de entrega)', 'Solo para bonitas · ¡Ya estamos ahí!', 16),
  ('phrase_hold',       'Frase · aún no llegamos (cuando lo marcas en el panel)', 'Aún no llegamos. Gracias por tu paciencia, ya casi.', 17),
  ('phrase_shipped',    'Frase · enviado por paquetería',          'Tu bolsa va en camino. Solo para bonitas.', 18),
  ('phrase_delivered',  'Frase · entregado',                       'Entregado. Gracias por ser parte de GJ Joli.', 19),
  ('phrase_cancelled',  'Frase · pedido cancelado',                'Este pedido fue cancelado. Escríbenos si necesitas ayuda.', 20);

-- Zona y paquetería de ejemplo (edítalas en el panel)
insert into zones (branch_id, name, address, lat, lng)
  select id, 'Punto de ejemplo · Plaza principal', 'Edita esta dirección en Zonas y envíos', 18.9186, -99.2343 from branches where slug = 'matriz';
insert into zone_slots (zone_id, weekday, start_time, end_time)
  select id, 1, '17:00', '19:00' from zones limit 1;
insert into shipping_regions (branch_id, name, price)
  select id, r.n, r.p from branches, (values ('Morelos', 90), ('Centro del país', 120), ('Resto de México', 150)) as r(n, p) where slug = 'matriz';

-- 12 bolsas de ejemplo (precio 450 · costo 220 · 5 piezas: cámbialos en Productos)
insert into products (branch_id, slug, name, color, description, price, cost, images)
select b.id, v.slug, v.name, v.color, 'Bolsa de mano estructurada con asa rígida y herraje dorado.', 450, 220, array[v.img]
from branches b, (values
  ('beige-croco',   'Collection Beige Croco',   'Beige',       '/catalog/bolsa-01.webp'),
  ('vino',          'Collection Vino',          'Vino',        '/catalog/bolsa-02.webp'),
  ('verde-olivo',   'Collection Verde Olivo',   'Verde olivo', '/catalog/bolsa-03.webp'),
  ('azul-rey',      'Collection Azul Rey',      'Azul rey',    '/catalog/bolsa-04.webp'),
  ('fucsia',        'Collection Fucsia',        'Fucsia',      '/catalog/bolsa-05.webp'),
  ('cafe',          'Collection Café',          'Café',        '/catalog/bolsa-06.webp'),
  ('rojo',          'Collection Rojo',          'Rojo',        '/catalog/bolsa-07.webp'),
  ('negro-croco',   'Collection Negro Croco',   'Negro',       '/catalog/bolsa-08.webp'),
  ('marfil',        'Collection Marfil',        'Marfil',      '/catalog/bolsa-09.webp'),
  ('rojo-relieve',  'Collection Rojo Relieve',  'Rojo',        '/catalog/bolsa-10.webp'),
  ('olivo-tartan',  'Collection Olivo Tartán',  'Olivo y tartán', '/catalog/bolsa-11.webp'),
  ('rosa-palo',     'Collection Rosa Palo',     'Rosa palo',   '/catalog/bolsa-12.webp')
) as v(slug, name, color, img)
where b.slug = 'matriz';

insert into stock_movements (branch_id, product_id, kind, qty, unit_cost, reason)
select branch_id, id, 'in', 5, 220, 'Inventario inicial' from products;
