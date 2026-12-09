# GJ Joli · Tienda virtual

Tienda en línea de bolsas de mano **GJ Joli · Solo para bonitas**, con puntos de entrega en mapa, envío por paquetería y un panel de administración con inventario, pedidos y finanzas.

## Características

**Tienda (pública, sin cuentas)**
- Catálogo con fotos, vista 360° (secuencia de imágenes) y video por bolsa.
- Descuentos por producto y cupones de descuento.
- Carrito y pedido sin registro. Cada pedido recibe un número de referencia (`GJ-XXXXXX`).
- Entrega en punto: la clienta elige el lugar en un mapa (Leaflet + OpenStreetMap), el día y la hora. Pago por transferencia o en efectivo al recibir.
- Paquetería: tarifa por región, dirección y pago por adelantado.
- Seguimiento del pedido: mensaje con el lema “ya estamos ahí” que aparece a la hora de entrega. Se calcula en el dispositivo, así que funciona aunque falle la señal. Desde el panel se puede marcar “aún no llegamos”.
- Pago por transferencia con comprobante (opcional) y mensaje de “pago completo” cuando lo confirmas.
- Marca aplicada según el manual de identidad (paleta, tipografías, monograma).

**Panel de administración (`/admin`)**
- Selector de sucursal (stock, zonas, pedidos y finanzas separados por sucursal).
- Resumen: ventas cobradas, ganancia bruta y neta, gastos, inversión en producto, inventario a costo, por cobrar y caja estimada.
- Productos: alta y edición, fotos, cuadros 360°, video, descuento, visibilidad.
- Stock: altas y bajas con costo promedio y bitácora de movimientos.
- Pedidos: búsqueda por referencia, marcar pago completo, ver comprobante, confirmar, enviar con guía, entregar, cancelar (regresa el stock) y aviso de llegada por punto.
- Zonas: puntos en mapa, días y horarios, tarifas de paquetería por región.
- Finanzas: gastos, ingresos y egresos de capital, movimientos de producto.
- Ajustes: datos bancarios, WhatsApp, **todas las frases editables**, cupones y sucursales.

## Stack

| Capa | Tecnología |
|---|---|
| Frontend | Next.js 14 (App Router), React 18, Tailwind CSS, Framer Motion |
| Mapas | Leaflet + OpenStreetMap (gratis, sin API key) |
| Backend | Supabase (PostgreSQL, Auth, Storage, RLS, funciones RPC) |
| Hosting | Vercel + GitHub |

## Estructura

```
src/
  app/
    (store)/            Tienda pública: inicio, producto, carrito, pedido
    admin/              Panel: resumen, pedidos, productos, zonas, finanzas, ajustes
  components/           ZoneMap, Viewer360, Splash, Hero, ProductCard…
  lib/                  Cliente Supabase, carrito, subida de archivos, formatos
supabase/
  schema.sql            Tablas, RLS, funciones y buckets
  seed.sql              Datos de ejemplo (12 bolsas, zona, tarifas, frases)
public/catalog/         Fotos de ejemplo
SETUP.md                Guía paso a paso de configuración
```

## Variables de entorno

Copia `.env.example` a `.env.local`:

| Variable | Descripción |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL del proyecto de Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Clave `anon` / publishable |
| `NEXT_PUBLIC_BRANCH_SLUG` | Slug de la sucursal que muestra esta tienda (por defecto `matriz`) |

## Comandos

```bash
npm install     # instala dependencias
npm run dev     # desarrollo en http://localhost:3000
npm run build   # compilación de producción
npm start       # sirve la compilación
```

## Modelo de datos

`branches` · `products` · `stock_movements` · `zones` · `zone_slots` · `shipping_regions` · `coupons` · `orders` · `order_items` · `expenses` · `capital_movements` · `settings`

- El stock de `products` se actualiza solo con un trigger sobre `stock_movements` (altas, bajas, ventas y cancelaciones).
- Los clientes no leen ni escriben tablas de pedidos directamente: usan las funciones `create_order`, `get_order`, `attach_proof` y `validate_coupon`, que validan stock, precios, descuentos, fechas y tarifas en el servidor.
- Cualquier usuario autenticado de Supabase es administrador (un solo nivel de privilegio). Desactiva el registro público en Supabase Auth.

## Seguridad

- RLS activo en todas las tablas. El público solo lee catálogo, zonas activas, tarifas y ajustes.
- Los comprobantes de pago se guardan en un bucket privado (máx. 5 MB, imagen o PDF).
- Nunca expongas la `service_role key` en el frontend. Esta app solo usa la clave `anon`.

## Despliegue

Consulta **SETUP.md** para la configuración completa de Supabase, GitHub y Vercel.

## Licencia

Uso privado de GJ Joli. Todos los derechos reservados.
# solobonitas
