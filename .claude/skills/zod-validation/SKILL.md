---
name: zod-validation
description: Validación con Zod 4 en Ian Store. Úsalo al validar cuerpos de peticiones de la API, recetas del avatar, formularios de checkout o datos JSONB, y al definir esquemas compartidos entre cliente y servidor.
---

# Zod 4 en Ian Store

El proyecto usa **Zod 4** (`zod@^4`). Algunas APIs cambiaron respecto a Zod 3; ante la duda revisa los tipos en `node_modules/zod`.

## Reglas

- Valida **toda** entrada externa en el servidor (body, query, webhook) con `schema.parse()`. El `ZodError` lo traduce `handle()` (`src/server/http.ts`) a un 422 con `details: [{ path, message }]`; no lo atrapes tú.
- Define el esquema junto a la lógica que lo usa (p. ej. `checkoutSchema` en `src/server/orders.ts`) y exporta el tipo con `z.infer<typeof schema>`.
- Campos de la API en `snake_case`, igual que el contrato OpenAPI.
- Mensajes de error en español: `z.string().email("Email inválido")`.
- Usa `.optional().default(...)` para opcionales con valor por defecto; `.max()` en todo string libre.
- Reglas de negocio compartidas cliente/servidor (p. ej. el regex del texto bordado `^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ\s]{1,12}$`, contraste de hilos, máximo 12 hilos) viven en `src/lib/*` como constantes y se reutilizan en ambos lados; no las dupliques.
- Valida datos JSONB leídos de la BD si su forma puede haber cambiado entre versiones.
- Colores: solo `threadId` de `src/lib/threads.ts` (usa `z.enum`/refine contra el catálogo), nunca hex libres.

## Ejemplo

```ts
import { z } from "zod";
const bodySchema = z.object({
  order_id: z.string().uuid(),
  status: z.enum(["EN_BORDADO", "CONTROL_CALIDAD"]),
  note: z.string().max(300).optional().default(""),
});
export const POST = handle(async (req: Request) => {
  const body = bodySchema.parse(await req.json());
  ...
});
```
