---
name: ianstore-design
description: Sistema visual de Ian Store con Tailwind CSS 4 (paleta "línea infantil", tokens @theme, motivo de pespunte, mobile-first 360 px). Úsalo al crear o rediseñar cualquier UI, componente o página, al elegir colores o tipografías, o junto con el skill frontend-design para que el resultado respete la marca.
---

# Diseño de Ian Store (Tailwind CSS 4)

Si está instalado el skill **frontend-design**, úsalo para la dirección creativa y aplica **estas restricciones de marca encima**: no inventes paletas ni fuentes nuevas.

## Tailwind 4

- Configuración CSS-first: **no hay `tailwind.config.js`**. Los tokens viven en `@theme { … }` de `src/app/globals.css` y generan utilidades (`bg-cream`, `text-ink`, `bg-brand`, `rounded-blob`, `shadow-soft`, `font-display`…).
- Para un token nuevo, añádelo a `@theme` (con comentario de contraste) en vez de usar valores arbitrarios `bg-[#...]` repetidos.
- Se compila con `@tailwindcss/turbopack` (ver `next.config.ts`).

## Paleta "línea infantil"

| Token | Hex | Uso |
|---|---|---|
| `cream` | #FFF8F1 | fondo de página |
| `paper` | #FFFFFF | tarjetas |
| `ink` | #3B2E4A (hilo T_PLUM) | texto principal (11.9:1) |
| `muted` | #76687F | texto secundario (4.9:1) |
| `line` | #F1E3D8 | bordes |
| `brand` / `brand-dark` | #C2416B (T_BERRY) / #A3345A | CTA, blanco encima (4.9:1) |
| `sage` | #2E7D74 | éxito / estados OK |
| `rosa` `celeste` `menta` `amarillo` `lavanda` `durazno` | pasteles | fondos de sección/chips, siempre con texto `ink` (≥ 7.5:1) |

- Los colores de marca corresponden a hilos reales (`src/lib/threads.ts`) para que puedan bordarse. Los colores del **avatar y del texto bordado** salen siempre de la carta de hilos (`threadId`), nunca de color pickers libres.
- Contraste mínimo WCAG AA (4.5:1 texto normal). Verifica cualquier combinación nueva.

## Tipografía y forma

- `font-display` (Fredoka) para títulos; `font-sans` (Nunito) para cuerpo. Cargadas con `next/font` en `layout.tsx`.
- Formas suaves y redondeadas (`rounded-blob`, `rounded-full` en botones), sombra `shadow-soft`.
- Motivo del bordado: clases `.stitch` (pespunte interior discontinuo) y `.stitch-line` (separador). Úsalas para tarjetas destacadas y separadores.
- Foco visible: ya global (`outline` frambuesa); no lo quites.

## Layout y UX

- **Mobile-first desde 360 px**. En el configurador la vista previa queda fija en la mitad superior y los controles táctiles abajo (objetivos ≥ 44 px).
- Contenedor `mx-auto max-w-6xl px-4`.
- Textos en español, tono cálido y cercano para padres.
- Elementos ocultos al imprimir (fichas del taller) llevan la clase `no-print`.
- El SVG del avatar se compone en cliente en < 100 ms: no añadas efectos que bloqueen ese render.

## Verificación

Abre la app (`.claude/launch.json` → `ianstore`) y revisa a 360 px y en escritorio con las herramientas del navegador; comprueba contraste y foco con teclado.
