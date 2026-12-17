# Little sultan — E-commerce de ropa de bebé con avatar bordado

Implementación del SDD *"Plataforma E-Commerce de Ropa de Bebé (0–18 Meses) con Configurador Visual de Avatares Bordados"*.

**Stack:** Next.js 16 (App Router, TypeScript) · Tailwind CSS 4 · Zustand · Zod · Prisma 6 + PostgreSQL 16 (JSONB) · Docker Compose.

## Puesta en marcha

```bash
npm install
cp .env.example .env          # ya existe en desarrollo
npm run setup                 # levanta Postgres (puerto 5433), aplica migraciones y siembra el catálogo
npm run dev                   # http://localhost:3000
```

- Tienda: `/` · Configurador: `/personalizar/body-manga-corta` · Carrito `/carrito` · Checkout `/checkout`
- Pasarela de pago **simulada**: `/pago/{session}` (emite el webhook firmado; opcionalmente lo reenvía para probar la idempotencia)
- Seguimiento del cliente: `/pedido/{id}`
- Taller (Basic Auth, `WORKSHOP_USER` / `WORKSHOP_PASSWORD` del `.env`): `/taller`
- OpenAPI: `/api/v1/openapi.json`

## Mapa SDD → código

| SDD | Implementación |
|---|---|
| RF-01/02 Catálogo y bastidor en mm | `src/lib/garments.ts` (zonas por modelo y talla, proyección proporcional), `garment_models.embroidery_zone_mm` |
| RF-03 Inventario por SKU `MODELO-COLOR-TALLA` | `garment_skus` (`stock_qty` + `reserved_qty`), reserva al crear la orden, descuento solo al pagar (`src/server/orders.ts`) |
| RF-04/05 Rasgos y skins | `src/lib/avatar/catalog.ts` (6 tonos, 5 ojos, 6 peinados, 5 colores, 11 skins) |
| RF-06 Reglas entre capas | `resolveLayers()` en `src/lib/avatar/engine.ts`: casco cerrado oculta el cabello y bloquea su selector; casco abierto usa variante `HELMET_FIT` bajo Z-70 |
| §5 Z-Index Stack 1000×1000 | `src/lib/avatar/layers.ts` (arte vectorial por capa Z-10…Z-70, clave de asset determinista) |
| RF-07 Texto bordado | regex `^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ\s]{1,12}$` en cliente y servidor, 2 tipografías, recto/arco, solo hilos con contraste suficiente |
| RF-08 Mockup + lupa 2.5× | `src/lib/mockup.ts` (filtro SVG de puntada, textura de tejido), botón *Lupa 2.5×* |
| RF-09 Carrito | `src/store/cart.ts` (receta JSON completa, miniatura PNG generada en cliente, desglose de precio) |
| RF-10 Regalo | dedicatoria + ocultar precios en guía de remisión |
| RF-11/12 Orden de manufactura y flujo de taller | webhook → `PENDIENTE_MATRIZ`; transiciones estrictas con QA obligatorio antes de `EMPACADO`; notificación al cliente en cada estado |
| §8 Pipeline | congelamiento de receta + ficha técnica (secuencia de agujas, cotas en mm, matrices .DST) en `src/server/spec.ts`; vista imprimible `/taller/ordenes/{id}` |
| RNF Fidelidad de color | `src/lib/threads.ts`: todo color es un `threadId` mapeado a Madeira Polyneon; no hay color pickers libres; límite de 12 hilos por diseño |
| RNF <100 ms | composición 100 % local en cliente (código isomórfico); el tiempo medido se muestra en la esquina de la vista previa |
| RNF Mobile-first 360 px | vista previa fija en la mitad superior, controles táctiles abajo |
| RNF Idempotencia | `payment_events.event_id` único + bloqueo `FOR UPDATE` + máquina de estados de pago |
| §9 Caché inmutable | sprites en `/api/v1/assets/layers/...` con `Cache-Control: max-age=31536000, immutable` |

## Decisiones y pendientes para producción

- **Arte:** los sprites son vectores SVG generados por código (sin PNG externos), lo que da composición instantánea y un render maestro vectorial. Sustituibles por arte ilustrado manteniendo las mismas claves de asset.
- **Códigos de hilo:** los códigos Madeira de `threads.ts` son de referencia; **validarlos contra la carta física** del taller.
- **Archivos .DST:** hoy se sirve una plantilla Tajima válida etiquetada por capa; el taller debe cargar las sub-matrices digitalizadas reales (Wilcom).
- **Pasarela de pago:** simulada (`/api/v1/payments/simulate`, deshabilitada en producción). Para integrar una pasarela real basta con emitir el mismo webhook firmado con HMAC (`x-signature`).
- **Colas y almacenamiento:** el pipeline de manufactura corre dentro de la transacción del webhook y los renders se guardan en `./storage`. En producción: BullMQ/Redis para el render pesado y S3 detrás de `src/server/storage.ts`.
- **Notificaciones:** se registran en la tabla `notifications` y en consola; conectar un proveedor de email.
- **Auth del taller:** Basic Auth vía `src/proxy.ts`; reemplazar por SSO.

## Paleta "línea infantil"

Pasteles suaves sobre crema cálido, con tinta ciruela y frambuesa como acento. Los colores de marca son hilos reales de la carta (`T_PLUM`, `T_BERRY`, `T_BABY_PINK`, `T_BABY_BLUE`, `T_MINT`, `T_LAVENDER`, `T_BUTTER` en `src/lib/threads.ts`), así que el logotipo y los acentos también se pueden bordar. Los tokens están en `src/app/globals.css`.

| Uso | Color | Contraste |
|---|---|---|
| Texto (ciruela) sobre crema | `#3B2E4A` / `#FFF8F1` | 11.9:1 |
| Texto secundario | `#76687F` | 4.9:1 |
| Botón principal (blanco sobre frambuesa) | `#C2416B` | 4.9:1 |
| Fondos pastel (rosa, celeste, menta, amarillo, lavanda, durazno) | ver tokens | ≥ 7.5:1 con la tinta |

Prendas: además de los 4 neutros del MVP se añadieron Rosa Cuarzo, Celeste Niebla, Menta Suave y Lavanda (192 SKUs). El selector del nombre solo ofrece hilos con contraste ≥ 2.2:1 sobre la prenda elegida.

## Ilustración con Gemini (opcional)

`POST /api/v1/ai/avatars` recibe los rasgos (texto libre como `"castaño"` o códigos del catálogo como `HAIR_CHESTNUT_LIGHT`), arma el prompt de bordado y llama a Gemini desde el servidor. Prisma guarda cada generación en `ai_avatar_generations` (rasgos, prompt, modelo, estado, imagen); la misma combinación se sirve desde caché sin volver a pagar. Estado: `GET /api/v1/ai/avatars/:id`; imagen: `GET /api/v1/ai/avatars/:id/image`.

Configura `GEMINI_API_KEY` (Google AI Studio) y opcionalmente `GEMINI_IMAGE_MODEL` en `.env`. La imagen es una referencia para el ponchado: el taller la digitaliza y asigna hilos reales de la carta.

## Línea adulta con diseño IA (polos, gorras, pantalones)

- **Diseñar** (`/disenar`): el cliente elige prenda, técnica (bordado o serigrafía), color, talla y 6 rasgos de listas cerradas (`src/lib/ai/traits.ts`). El servidor arma el prompt y llama a Gemini.
- **Ingreso con Google** obligatorio para generar (OAuth 2.0 + PKCE, sin librerías; `src/server/auth.ts`). Sesiones en `sessions` (solo hash del token).
- **Límite**: 3 imágenes generadas por usuario y prenda en una ventana móvil de 24 h (`ai_attempts`). Los fallos de la IA y los resultados de caché no cuentan. Un bloqueo consultivo de PostgreSQL impide superar el límite con clics simultáneos.
- **Galería** (`/galeria`): todos los diseños generados; usar uno no gasta intentos. Solo muestra el nombre de pila del autor.
- **Compra**: el ítem viaja con receta `AI_DESIGN`; al pagarse se congela una ficha con la imagen original y pasos de ponchado o separación de colores.
- Desarrollo sin costo: `AI_IMAGE_PROVIDER="mock"` en `.env` genera imágenes locales (ignorado en producción).

Configurar en `.env`: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` (URI de redirección `{APP_URL}/api/v1/auth/google/callback`) y `GEMINI_API_KEY`.

## Despliegue en Vercel

1. Importa el repositorio en Vercel (framework: Next.js). Vercel usa el script `vercel-build`: `prisma generate && prisma migrate deploy && next build`.
2. **Storage → Neon (Postgres)**: crea la base y conéctala al proyecto. Agrega `DATABASE_URL` (con pooler) y `DATABASE_URL_UNPOOLED` (directa, para migraciones).
3. **Storage → Blob**: crea un almacén **privado** y conéctalo (agrega `BLOB_READ_WRITE_TOKEN`). Las imágenes de IA y los mockups se guardan ahí; sin token se usa `./storage` en disco (solo desarrollo).
4. **Variables de entorno** (Settings → Environment Variables): `APP_URL` (https://tu-dominio), `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GEMINI_API_KEY`, `GEMINI_IMAGE_MODEL`, `WORKSHOP_USER`, `WORKSHOP_PASSWORD`, `PAYMENT_WEBHOOK_SECRET`. Opcional: `BLOB_ACCESS="public"` si el almacén es público, y `ENABLE_PAYMENT_SIMULATOR="true"` solo para demos.
5. En Google Cloud agrega la URI de redirección `https://tu-dominio/api/v1/auth/google/callback`.
6. Primer despliegue y, una sola vez, carga el catálogo desde tu equipo con la URL de producción:
   `DATABASE_URL="<url de Neon>" DATABASE_URL_UNPOOLED="<url directa>" npx prisma db seed`

## Despliegue en Railway

Railway ejecuta la tienda como un servidor Node siempre encendido. No hace falta Vercel Blob: las imágenes se guardan en un volumen persistente.

1. **New Project → Deploy from GitHub repo** y elige este repositorio. Railpack detecta Next.js y usa los scripts de `package.json`:
   - build: `npm run build` (el `postinstall` ejecuta `prisma generate`)
   - start: `npm start` = `prisma migrate deploy && next start` (aplica migraciones al arrancar; `next start` usa el `PORT` de Railway)
2. **+ New → Database → PostgreSQL** en el mismo proyecto.
3. **Volumen**: en el servicio de la tienda, *Add Volume* con un mount path, por ejemplo `/data`. La tienda guarda ahí renders e imágenes de IA automáticamente (`RAILWAY_VOLUME_MOUNT_PATH`); para otra carpeta usa `STORAGE_DIR`.
4. **Variables** del servicio de la tienda:
   - `DATABASE_URL=${{Postgres.DATABASE_URL}}`
   - `DATABASE_URL_UNPOOLED=${{Postgres.DATABASE_URL}}` (Railway no usa pooler: la misma URL)
   - `APP_URL=https://${{RAILWAY_PUBLIC_DOMAIN}}` (o tu dominio propio)
   - `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GEMINI_API_KEY`, `GEMINI_IMAGE_MODEL`, `WORKSHOP_USER`, `WORKSHOP_PASSWORD`, `PAYMENT_WEBHOOK_SECRET`
   - Opcional, solo para demos: `ENABLE_PAYMENT_SIMULATOR="true"`. No definas `BLOB_READ_WRITE_TOKEN`.
5. **Settings → Networking → Generate Domain** para obtener la URL pública, y agrégala en Google Cloud como URI de redirección: `https://<dominio>/api/v1/auth/google/callback`.
6. Carga el catálogo una sola vez desde tu equipo, con la URL pública de la base (pestaña *Connect* de Postgres):
   `DATABASE_URL="<url pública>" DATABASE_URL_UNPOOLED="<url pública>" npx prisma db seed`

Notas: un servicio con volumen no admite réplicas, y durante cada despliegue la tienda puede quedar unos segundos sin responder.
