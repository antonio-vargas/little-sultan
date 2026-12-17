---
name: prisma-postgres
description: Trabajo con Prisma 6 + PostgreSQL 16 (JSONB) en Ian Store. Úsalo al cambiar prisma/schema.prisma, crear migraciones, editar el seed, escribir consultas en src/server/*, transacciones, bloqueos FOR UPDATE, inventario/reservas o pagos idempotentes.
---

# Prisma + PostgreSQL en Ian Store

- Esquema: `prisma/schema.prisma` · Migraciones: `prisma/migrations/` · Seed: `prisma/seed.ts` (se ejecuta con `tsx`).
- Cliente único: `import { prisma } from "@/server/db"` (singleton en `globalThis` para el hot reload). Nunca hagas `new PrismaClient()` en otro sitio.
- Postgres corre en Docker (`docker-compose.yml`, puerto **5433**). `DATABASE_URL` en `.env`.

## Comandos

```
npm run db:up        # levanta Postgres
npm run db:migrate   # prisma migrate dev (crea + aplica migración)
npm run db:seed      # siembra catálogo (192 SKUs)
npm run setup        # up + migrate deploy + seed
npx prisma generate  # tras cambiar el schema sin migrar
```

## Convenciones del esquema

- Modelos en PascalCase y campos en camelCase, mapeados a tablas/columnas `snake_case` con `@@map` / `@map`. Mantén ambos en toda tabla nueva.
- IDs `String @id @default(uuid()) @db.Uuid`. En SQL crudo castea: `${id}::uuid`.
- Dinero: `Decimal @db.Decimal(10, 2)`; conviértelo con `Number(x)` al serializar y redondea con `money()` de `src/server/http.ts`.
- Datos flexibles (zonas de bordado, recetas del avatar) en `Json` (JSONB). Documenta su forma con un comentario `///` encima del campo y valida con Zod al leer/escribir.
- Enums en MAYÚSCULAS en español (`PaymentStatus`, `ProductionStatus`). Las transiciones de producción son estrictas (ver `src/server/orders.ts`); no saltes estados ni omitas QA antes de `EMPACADO`.
- Nunca edites una migración ya aplicada; crea una nueva con `npm run db:migrate -- --name <descripcion>`.

## Patrones de consistencia (no romper)

- **Inventario por SKU**: `stock_qty` + `reserved_qty`. Se reserva al crear la orden, se descuenta solo al pagar y se libera al expirar (`releaseExpiredReservations`).
- **Transacciones**: usa `prisma.$transaction(async (tx) => …)` y pasa `tx` (tipo `Prisma.TransactionClient`) a los helpers; no mezcles `prisma` y `tx` dentro de la misma transacción.
- **Bloqueo de filas**: para cambios de estado concurrentes, `SELECT … FOR UPDATE` con `tx.$queryRaw` antes de actualizar.
- **Idempotencia de pagos**: `payment_events.event_id` es único; un webhook repetido no debe duplicar efectos.
- Actualizaciones condicionales con `updateMany({ where: { id, estadoEsperado } })` y comprobación de `count`.
- SQL crudo siempre con tagged templates (`$queryRaw\`…${valor}\``), nunca concatenando strings.

## Verificación

`npm run typecheck` y, si cambiaste el schema, `npm run db:migrate` + `npm run db:seed` contra la BD local.
