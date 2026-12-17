---
name: nextjs-16
description: Convenciones de Next.js 16.5 (App Router) en Ian Store. Úsalo antes de crear o modificar páginas, layouts, route handlers en src/app, el proxy (src/proxy.ts), metadata, fuentes o la config de Turbopack. Next 16 tiene cambios incompatibles con versiones anteriores (params asíncronos, proxy en lugar de middleware).
---

# Next.js 16 en Ian Store

Esta versión de Next **no es la de tus datos de entrenamiento**. Antes de usar una API que no veas ya en el código, lee la guía correspondiente en `node_modules/next/dist/docs/`:

- `app/getting-started/` — layouts-and-pages, route-handlers, proxy, caching, fetching-data, mutating-data, fonts, css, error-handling
- `app/api-reference/file-conventions/` y `app/api-reference/functions/` — referencia exacta
- `app/guides/` — temas avanzados

Respeta los avisos de deprecación de `next dev` / `next build`.

## Reglas del proyecto

1. **`params` y `searchParams` son `Promise`** en páginas, layouts y route handlers. Siempre `await`:
   ```tsx
   export default async function Page({ params, searchParams }: {
     params: Promise<{ slug: string }>;
     searchParams: Promise<{ color?: string }>;
   }) {
     const [{ slug }, sp] = await Promise.all([params, searchParams]);
   }
   ```
2. **Proxy, no middleware**: el archivo es `src/proxy.ts` y exporta `function proxy(req)` + `config.matcher`. Protege `/taller` y `/api/v1/workshop` con Basic Auth. No crees `middleware.ts`.
3. **Route handlers** viven en `src/app/api/v1/**/route.ts`, envueltos en `handle()` de `src/server/http.ts`:
   ```ts
   import { ApiError, handle, json } from "@/server/http";
   export const dynamic = "force-dynamic";
   export const GET = handle(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
     const { id } = await ctx.params;
     if (!found) throw new ApiError(404, "No encontrado");
     return json({ ... });
   });
   ```
   - Errores de negocio → `throw new ApiError(status, mensaje)`; `ZodError` → 422 automático.
   - Respuestas JSON en `snake_case` (contrato público, ver `/api/v1/openapi.json`). Si agregas un endpoint, actualiza el OpenAPI.
   - Mantén el prefijo `/api/v1`.
4. **Server vs client**: la lógica de dominio y Prisma va en `src/server/*` (solo servidor). Código isomórfico (motor del avatar, hilos, prendas) en `src/lib/*`. Componentes interactivos con `"use client"` en `src/components/*`. Nunca importes `@/server/db` desde un componente cliente (solo `import type`).
5. Páginas que leen la BD usan `export const dynamic = "force-dynamic"`.
6. Estado persistido en `localStorage` (carrito): protege el render con `useHydrated()` de `src/lib/useHydrated.ts` para evitar desajustes de hidratación.
7. Fuentes vía `next/font/google` en `src/app/layout.tsx` (Fredoka/Nunito como variables CSS); no añadas `<link>` a Google Fonts.
8. Tailwind se procesa con `@tailwindcss/turbopack` configurado en `next.config.ts` (regla `*.css`). No agregues PostCSS.
9. Textos de UI en español (es-PE), `lang="es"`.

## Verificación

```
npm run typecheck
npm run lint
npm run build   # cuando toques rutas o config
```
Para ver cambios en el navegador usa la config `ianstore` de `.claude/launch.json` (`npm run dev`, puerto 3000).
