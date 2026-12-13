# Guía de configuración · GJ Joli

Sigue los pasos en orden. Tiempo estimado: 30 a 40 minutos.

## 0. Requisitos

- Node.js 18.18 o superior (`node -v`) y Git.
- Cuentas gratuitas en [Supabase](https://supabase.com), [GitHub](https://github.com) y [Vercel](https://vercel.com).

---

## 1. Crear el proyecto en Supabase

1. Entra a Supabase → **New project**.
2. Nombre: `gj-joli`. Elige una **contraseña de base de datos** y guárdala. Región: la más cercana (por ejemplo `East US` o `South America`).
3. Espera a que termine de crearse (1 a 2 minutos).

## 2. Crear tablas, seguridad y datos de ejemplo

1. En Supabase abre **SQL Editor → New query**.
2. Pega **todo** el contenido de `supabase/schema.sql` y presiona **Run**. Debe terminar con “Success”.
3. Abre otra consulta nueva, pega `supabase/seed.sql` y presiona **Run**.
   - Crea la sucursal `matriz`, 12 bolsas de ejemplo (precio 450, costo 220, 5 piezas), un punto de entrega de ejemplo, tarifas de paquetería y todas las frases.
4. Verifica en **Table Editor** que existen `products`, `orders`, `zones`, etc.
5. En **Storage** deben aparecer los buckets `products` (público) y `proofs` (privado).

> Si ejecutas `schema.sql` dos veces verás errores de “already exists”. Es normal; no lo repitas.

Si ya ejecutaste una versión anterior de `schema.sql` y la tienda o el panel muestran
errores `403` / `42501` al consultar Supabase, ejecuta una sola vez esta corrección
en **SQL Editor**. Las políticas RLS siguen limitando las filas accesibles:

```sql
grant usage on schema public to anon, authenticated;
grant select on public.branches, public.settings, public.products, public.zones,
  public.zone_slots, public.shipping_regions to anon;
grant select, insert, update, delete on public.branches, public.settings, public.products,
  public.stock_movements, public.zones, public.zone_slots, public.shipping_regions,
  public.coupons, public.orders, public.order_items, public.expenses,
  public.capital_movements to authenticated;
```

## 3. Crear tu usuario administrador

1. **Authentication → Users → Add user → Create new user**.
2. Escribe tu correo y una contraseña segura. Marca **Auto Confirm User**.
3. **Desactiva el registro público** (importante: cualquier usuario autenticado es administrador):
   **Authentication → Sign In / Providers** (o *Settings*) → apaga **Allow new users to sign up**.

## 4. Obtener las llaves de la API

1. **Project Settings → API** (o **API Keys**).
2. Copia **Project URL** y la llave **anon / publishable**.
3. **No uses** la `service_role` / secret key en esta app.

## 5. Ejecutar en local

```bash
cd gj-joli-store
cp .env.example .env.local
```

Edita `.env.local`:

```
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=tu-llave-anon
NEXT_PUBLIC_BRANCH_SLUG=matriz
```

`NEXT_PUBLIC_BRANCH_SLUG` es opcional cuando solo hay una sucursal activa. Si hay varias, configúralo con el slug de la sucursal que corresponde a esta tienda.

```bash
npm install
npm run dev
```

- Tienda: http://localhost:3000
- Panel: http://localhost:3000/admin (entra con el usuario del paso 3)

## 6. Configuración inicial en el panel

1. **Ajustes**: WhatsApp (solo números con lada, ejemplo `5217771234567`), datos bancarios y las frases. Presiona **Guardar datos y frases**.
2. **Productos y stock**: ajusta precio, costo y descuento de cada bolsa. Usa **Stock** para altas y bajas.
3. **Zonas y envíos**: edita o crea tus puntos de entrega (clic en el mapa para ubicarlos), agrega días y horarios, y ajusta las tarifas por región. Un punto sin horarios no aparece en la tienda.
4. **Finanzas**: registra tu aportación inicial de capital (Ingreso) y tus gastos.
5. Haz un pedido de prueba en la tienda y revísalo en **Pedidos**. Cancélalo después para regresar el stock.

## 7. Subir a GitHub

Si ya usas otra cuenta de GitHub en esta computadora, configura una llave SSH
separada para la cuenta que tiene acceso al repositorio. Esto evita cambiar la
cuenta que ya usas. Ejecuta estos comandos en **Git Bash**:

1. Crea una llave nueva con un nombre propio (no sobrescribas una llave existente):

```bash
ssh-keygen -t ed25519 -C "correo-de-tu-cuenta-de-github" -f ~/.ssh/id_ed25519_gjbonitas
```

2. Inicia el agente SSH, agrega la llave y copia la llave pública:

```bash
eval "$(ssh-agent -s)"
ssh-add ~/.ssh/id_ed25519_gjbonitas
clip < ~/.ssh/id_ed25519_gjbonitas.pub
```

3. Entra a GitHub con la cuenta que tiene acceso al repositorio, abre
   **Settings → SSH and GPG keys → New SSH key**, pega la llave copiada y guárdala.
   Asegúrate de haber aceptado la invitación y tener permiso **Write** en el
   repositorio. Comparte únicamente la llave pública (`.pub`), nunca el archivo
   privado sin `.pub`.
4. Abre `~/.ssh/config` en un editor. Si no existe, créalo. Agrega este bloque
   sin borrar las demás configuraciones:

```sshconfig
Host github-gjbonitas
  HostName github.com
  User git
  IdentityFile ~/.ssh/id_ed25519_gjbonitas
  IdentitiesOnly yes
```

5. Comprueba que GitHub reconoce la cuenta correcta:

```bash
ssh -T git@github-gjbonitas
```

El mensaje debe indicar el usuario de GitHub al que agregaste la llave.

Desde la carpeta del proyecto, configura el nombre y correo que aparecerán en tus
commits (usa los de la cuenta correcta) y conecta el remoto:

```bash
cd /c/dev/gj-joli-store
git init -b main
git config user.name "Tu nombre"
git config user.email "correo-de-tu-cuenta-de-github"
git add .
git commit -m "GJ Joli tienda"
git remote add origin git@github-gjbonitas:gjbonitas/solobonitas.git
git push -u origin main
```

Si ya existe un remoto llamado `origin`, actualízalo en lugar de volver a agregarlo:

```bash
git remote set-url origin git@github-gjbonitas:gjbonitas/solobonitas.git
```

Después de la primera subida, para publicar cambios usa:

```bash
git add .
git commit -m "Describe tus cambios"
git push
```

`git config user.name` y `user.email` solo identifican la autoría de los commits;
la llave SSH es la que autentica la cuenta al subir cambios. Si el repositorio
remoto ya tiene commits y `git push` se rechaza, no uses `--force`: primero integra
el contenido remoto o clona el repositorio y copia allí tus archivos.

`.env.local` ya está en `.gitignore`. No lo subas.

## 8. Desplegar en Vercel (enlace abierto, sin pedir inicio de sesión)

1. Vercel → **Add New → Project** → importa el repositorio.
2. Framework: Next.js (se detecta solo).
3. En **Environment Variables** agrega `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY` para Production, Preview y Development. `NEXT_PUBLIC_BRANCH_SLUG` solo es necesario cuando hay varias sucursales activas.
4. Presiona **Deploy**.
5. **Quita la protección de acceso** para que el enlace abra sin login de Vercel:
   **Project → Settings → Deployment Protection → Vercel Authentication → Disabled** (aplica a *All Deployments*) y guarda.
   Verifica abriendo el enlace en una ventana de incógnito.
6. Cada `git push` a `main` vuelve a desplegar. El catálogo se actualiza solo (cache de 30 segundos).

### Dominio propio (opcional)
Vercel → **Settings → Domains** → agrega tu dominio y sigue las instrucciones de DNS.

## 9. Cómo usar vista 360° y video

- **360°**: toma de 24 a 36 fotos girando la bolsa sobre una base (cada 10° a 15°), con la misma luz y distancia. Nómbralas en orden (`01.jpg`, `02.jpg`…). En **Productos → Editar → Vista 360°** selecciónalas todas a la vez. Se convierten a WebP y se ordenan por nombre.
- **Video**: MP4 o WebM de hasta 50 MB, o pega un enlace directo.
- Todas las imágenes que subas se comprimen a WebP (máx. 1400 px) para que la tienda cargue rápido.

## 10. Operación diaria

- **Cobro por transferencia**: la clienta ve su referencia `GJ-XXXXXX`. Búscala en **Pedidos** y presiona **Marcar pago completo**; ella verá el mensaje de pago completo. Puede subir su comprobante (**Ver comprobante** lo abre por 5 minutos).
- **Aviso “ya estamos ahí”**: aparece solo a la hora “Desde” del horario elegido. Si vas tarde, en **Pedidos → Entregas en puntos** presiona **Aún no llegamos** para ese punto y fecha; **Quitar aviso** lo regresa al modo automático.
- **Efectivo**: al presionar **Marcar entregado** el pedido queda pagado automáticamente.
- **Paquetería**: **Marcar enviado** pide la guía; la clienta la ve en su seguimiento.
- **Cancelar** un pedido regresa las piezas al stock.
- **Descuentos**: por producto (botón **Descuento**) o con cupones en **Ajustes**.

## 11. Abrir otra sucursal

1. **Ajustes → Sucursales → Abrir sucursal**.
2. Cámbiate a ella con el selector de arriba y crea sus productos, zonas, tarifas y finanzas.
3. Para publicar su tienda, crea otro proyecto en Vercel con el mismo repositorio y `NEXT_PUBLIC_BRANCH_SLUG` igual al slug de esa sucursal.

## 12. Notas importantes

- **Vercel Hobby (gratis)** es para uso **no comercial** según sus términos. Una tienda que vende es uso comercial: para operar de forma estable considera el plan Pro, o desplegar el mismo código en otro hosting (Netlify, Cloudflare Pages).
- **Supabase gratis** pausa el proyecto tras una semana sin actividad; se reactiva desde el panel. Incluye 1 GB de archivos y 500 MB de base de datos. Si subes muchos videos, vigila el espacio.
- **Respaldos**: en el plan gratis no hay respaldos automáticos descargables. Exporta tus tablas (CSV) desde Table Editor de forma periódica.
- **Mapa**: usa los mosaicos públicos de OpenStreetMap, adecuados para tráfico bajo o medio. Si crece mucho, cambia el proveedor de mosaicos en `src/components/ZoneMap.jsx`.
- **Comprobantes**: el bucket `proofs` acepta subidas anónimas limitadas a 5 MB e imagen o PDF. Borra comprobantes viejos desde Storage cuando ya no los necesites.
- **Seguridad**: usa una contraseña larga para el admin, mantén desactivado el registro público y no compartas la `service_role key`.

## 13. Solución de problemas

| Problema | Solución |
|---|---|
| La tienda sale vacía | Revisa las variables de entorno en Vercel y que ejecutaste `seed.sql`. Espera 30 s por la cache. |
| No puedo entrar a `/admin` | Verifica el usuario en Authentication → Users y que esté confirmado. |
| “permission denied” o tabla vacía en el panel | Entra con sesión iniciada; las políticas de administrador requieren usuario autenticado. |
| El mapa no carga mosaicos | Revisa tu conexión; OpenStreetMap debe ser accesible. |
| Un punto de entrega no aparece | Debe estar visible y tener al menos un horario activo. |
| Error al subir archivos | Revisa que existan los buckets `products` y `proofs` y el límite de tamaño. |
| El enlace de Vercel pide iniciar sesión | Desactiva **Vercel Authentication** en Deployment Protection (paso 8.5). |
