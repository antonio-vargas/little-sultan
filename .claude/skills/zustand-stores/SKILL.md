---
name: zustand-stores
description: Estado de cliente con Zustand 5 en Ian Store (carrito persistido y configurador del avatar). Úsalo al crear o modificar stores en src/store, al leer estado en componentes cliente o al cambiar la forma del carrito guardado en localStorage.
---

# Zustand 5 en Ian Store

Stores en `src/store/`:
- `cart.ts` — `useCart`, persistido en `localStorage` con `persist` (clave `ianstore-cart`, `version: 1`). Cada ítem guarda la receta JSON completa, miniatura PNG (data URL), desglose de precio y cantidad (1–5).
- `configurator.ts` — `useConfigurator`, estado efímero del configurador (selección de rasgos, texto bordado, color y talla).

## Reglas

- Archivo con `"use client"`; patrón `create<State>()(...)` (doble paréntesis, necesario para tipar con middlewares en v5).
- Acciones dentro del store, actualizaciones inmutables con `set((s) => ...)`.
- En componentes, selecciona solo lo necesario: `const items = useCart((s) => s.items)`. Si el selector devuelve un objeto/array nuevo, usa `useShallow` de `zustand/react/shallow` para evitar renders infinitos.
- Los stores son **solo cliente**: no los importes en Server Components ni en `src/server/*`. Los tipos de dominio se importan con `import type`.
- Estado persistido + SSR: renderiza contenido dependiente del carrito solo tras `useHydrated()` (`src/lib/useHydrated.ts`).
- Si cambias la forma de `CartItem`, **sube `version`** del `persist` y añade `migrate` (o descarta el estado viejo); si no, los carritos guardados romperán la UI.
- El precio del carrito es informativo: el servidor recalcula y valida la receta al crear la orden (`validateRecipe` en `src/server/recipe.ts`). Nunca confíes en precios del cliente.
- Valores por defecto (p. ej. `DEFAULT_SELECTION`) deben ser códigos válidos del catálogo en `src/lib/avatar/catalog.ts`.
