/**
 * Motor de reglas y composición del avatar (SDD §3.2, §5, §7).
 * Código isomórfico: el cliente compone localmente; el servidor re-resuelve y valida
 * cada receta antes de aceptarla (nunca confía en resolved_layers enviado por el cliente).
 */
import { z } from "zod";
import { thread, threadLabel, MAX_THREADS_PER_DESIGN, type ThreadId } from "../threads";
import { layerArt, resolveSatin, satinDefs } from "./layers";
import type { SkinRules } from "./catalog";

// ---------------------------------------------------------------- tipos
export type FontStyle = "ROUNDED_BLOCK" | "SCRIPT";
export type TextLayout = "STRAIGHT" | "ARC";

export interface AvatarSelection {
  skin_tone: string;
  eye_color: string;
  hair_style: string;
  hair_color: string;
  skin_theme: string;
}

export interface CustomText {
  enabled: boolean;
  content: string;
  font_style: FontStyle;
  layout: TextLayout;
  thread_id: string;
  thread_code?: string;
}

export interface ResolvedLayer {
  z: number;
  layer: string;
  asset: string;
}

export interface AvatarRecipe {
  recipe_version: "1.0";
  garment: {
    sku_code: string;
    placement: string;
    max_dimensions_mm: { width: number; height: number };
  };
  avatar: AvatarSelection & { resolved_layers: ResolvedLayer[] };
  custom_text: CustomText;
}

export interface ManifestAttribute {
  code: string;
  displayName: string;
  group?: string | null;
  rules: Record<string, unknown>;
  swatchHex?: string;
}

export interface Manifest {
  version: string;
  categories: Record<"SKIN_TONE" | "EYE_COLOR" | "HAIR_STYLE" | "HAIR_COLOR" | "SKIN_THEME", ManifestAttribute[]>;
  textThreads: { id: string; hex: string; name: string; code: string }[];
  textPrice: number;
  layerBaseUrl: string;
  maxThreads: number;
}

// ---------------------------------------------------------------- validación (SDD §9)
export const TEXT_REGEX = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ\s]{1,12}$/;

export const recipeSchema = z.object({
  recipe_version: z.literal("1.0"),
  garment: z.object({
    sku_code: z.string().min(3).max(40),
    placement: z.string().optional(),
    max_dimensions_mm: z.object({ width: z.number(), height: z.number() }).optional(),
  }),
  avatar: z.object({
    skin_tone: z.string(),
    eye_color: z.string(),
    hair_style: z.string(),
    hair_color: z.string(),
    skin_theme: z.string(),
    resolved_layers: z.array(z.any()).optional(),
  }),
  custom_text: z
    .object({
      enabled: z.boolean(),
      content: z.string().max(12).default(""),
      font_style: z.enum(["ROUNDED_BLOCK", "SCRIPT"]).default("ROUNDED_BLOCK"),
      layout: z.enum(["STRAIGHT", "ARC"]).default("STRAIGHT"),
      thread_id: z.string().default("T_PLUM"),
      thread_code: z.string().optional(),
    })
    .superRefine((t, ctx) => {
      if (t.enabled && !TEXT_REGEX.test(t.content)) {
        ctx.addIssue({
          code: "custom",
          path: ["content"],
          message: "El nombre admite de 1 a 12 letras (sin números ni símbolos).",
        });
      }
    }),
});

export type RecipeInput = z.infer<typeof recipeSchema>;

// ---------------------------------------------------------------- resolución de capas (RF-06)
export function findAttr(m: Manifest, cat: keyof Manifest["categories"], code: string) {
  return m.categories[cat].find((a) => a.code === code);
}

export function skinRules(m: Manifest, skinCode: string): SkinRules {
  const s = findAttr(m, "SKIN_THEME", skinCode);
  if (!s) throw new Error(`Skin no disponible: ${skinCode}`);
  return s.rules as unknown as SkinRules;
}

/** El selector de cabello se oculta cuando la skin lleva casco cerrado. */
export function hairSelectable(m: Manifest, skinCode: string): boolean {
  return !skinRules(m, skinCode).hides_hair;
}

export function resolveLayers(m: Manifest, sel: AvatarSelection, text?: CustomText | null): ResolvedLayer[] {
  const rules = skinRules(m, sel.skin_theme);
  const hairStyle = findAttr(m, "HAIR_STYLE", sel.hair_style);
  const hairVariant = rules.hides_hair ? null : rules.hair_variant === "HELMET_FIT" ? "HELMET_FIT" : "STD";
  const layers: ResolvedLayer[] = [];

  if (hairVariant === "STD" && hairStyle?.rules.has_back) {
    layers.push({ z: 10, layer: "layer_hair_back", asset: `hair_back/${sel.hair_style}__${sel.hair_color}.svg` });
  }
  layers.push({ z: 20, layer: "layer_skin_body", asset: `skin_body/${sel.skin_theme}__${sel.skin_tone}.svg` });
  layers.push({ z: 30, layer: "layer_hands", asset: `hands/${sel.skin_tone}__${rules.hands_pose}.svg` });
  layers.push({ z: 40, layer: "layer_head_base", asset: `head_base/${sel.skin_tone}__${rules.head_variant}.svg` });
  layers.push({ z: 50, layer: "layer_eyes", asset: `eyes/${sel.eye_color}.svg` });
  if (hairVariant && !(hairVariant === "HELMET_FIT" && sel.hair_style === "HAIR_BABY_FUZZ")) {
    layers.push({
      z: 60,
      layer: "layer_hair_front",
      asset: `hair_front/${sel.hair_style}__${sel.hair_color}__${hairVariant}.svg`,
    });
  }
  if (rules.has_headgear) {
    layers.push({ z: 70, layer: "layer_skin_headgear", asset: `skin_headgear/${sel.skin_theme}.svg` });
  }
  if (text?.enabled && text.content.trim()) {
    layers.push({ z: 80, layer: "layer_embroidery_text", asset: `text/${text.font_style}__${text.layout}__${text.thread_id}` });
  }
  return layers.sort((a, b) => a.z - b.z);
}

// ---------------------------------------------------------------- composición SVG
const FONT_FAMILY: Record<FontStyle, string> = {
  ROUNDED_BLOCK: "'Arial Rounded MT Bold','Varela Round','Nunito','Trebuchet MS',Arial,sans-serif",
  SCRIPT: "'Segoe Script','Brush Script MT','Lucida Handwriting','Comic Sans MS',cursive",
};

function escapeXml(s: string): string {
  return s.replace(/[<>&"']/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" })[c]!);
}

function textSvg(t: CustomText, uid: string): string {
  const content = escapeXml(t.content.trim());
  const hex = thread(t.thread_id).hex;
  const len = Math.max(content.length, 1);
  const size = Math.min(140, Math.round(800 / (len * 0.6)));
  const common = `font-family="${FONT_FAMILY[t.font_style]}" font-weight="${t.font_style === "SCRIPT" ? 700 : 800}" font-size="${size}" fill="${hex}" text-anchor="middle" letter-spacing="${t.font_style === "SCRIPT" ? 0 : 4}"`;
  if (t.layout === "ARC") {
    return (
      `<path id="${uid}-arc" d="M140 790 Q500 1080 860 790" fill="none"/>` +
      `<text ${common} dominant-baseline="middle"><textPath href="#${uid}-arc" startOffset="50%">${content}</textPath></text>`
    );
  }
  return `<text x="500" y="${960 - Math.round((140 - size) / 3)}" ${common}>${content}</text>`;
}

export interface ComposeOptions {
  stitch?: boolean;
  uid?: string;
  /** atributos extra para la etiqueta <svg> (x, y, width, height al anidar en el mockup) */
  attrs?: string;
}

/** Filtro de simulación de puntada (RF-08): estrías de hilo + relieve con sombra. */
export function stitchFilter(id: string): string {
  return `<filter id="${id}" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB">
<feTurbulence type="fractalNoise" baseFrequency="0.035 0.9" numOctaves="2" seed="7" result="n"/>
<feColorMatrix in="n" type="saturate" values="0" result="g"/>
<feComponentTransfer in="g" result="g2"><feFuncR type="linear" slope="0.45" intercept="0.68"/><feFuncG type="linear" slope="0.45" intercept="0.68"/><feFuncB type="linear" slope="0.45" intercept="0.68"/></feComponentTransfer>
<feBlend in="SourceGraphic" in2="g2" mode="multiply" result="shaded"/>
<feComposite in="shaded" in2="SourceAlpha" operator="in" result="clip"/>
<feDropShadow in="clip" dx="2" dy="3" stdDeviation="2.2" flood-color="#000" flood-opacity="0.35"/>
</filter>`;
}

export function composeAvatarSvg(layers: ResolvedLayer[], text: CustomText | null | undefined, opts: ComposeOptions = {}): string {
  const uid = opts.uid ?? "av";
  const hasText = !!(text?.enabled && text.content.trim());
  const art = layers
    .filter((l) => l.z < 80)
    .map((l) => `<g data-z="${l.z}" data-layer="${l.layer}">${resolveSatin(layerArt(l.asset).svg, uid, !!opts.stitch)}</g>`)
    .join("");
  const avatar = hasText ? `<g transform="translate(100 -10) scale(0.8)">${art}</g>` : art;
  const txt = hasText ? `<g data-z="80" data-layer="layer_embroidery_text">${textSvg(text!, uid)}</g>` : "";
  const filter = opts.stitch ? `<defs>${stitchFilter(`${uid}-stitch`)}${satinDefs(uid)}</defs>` : "";
  const wrapOpen = opts.stitch ? `<g filter="url(#${uid}-stitch)">` : "<g>";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" ${opts.attrs ?? ""}>${filter}${wrapOpen}${avatar}${txt}</g></svg>`;
}

/** Secuencia de hilos (orden de aparición por capa Z = orden de agujas). */
export function designThreads(layers: ResolvedLayer[], text?: CustomText | null): ThreadId[] {
  const seq: string[] = [];
  for (const l of layers) {
    if (l.z >= 80) continue;
    for (const t of layerArt(l.asset).threads) if (!seq.includes(t)) seq.push(t);
  }
  // El contorno café se borda al final de las capas de relleno
  const outline = seq.indexOf("T_OUTLINE");
  if (outline >= 0) {
    seq.splice(outline, 1);
    seq.push("T_OUTLINE");
  }
  if (text?.enabled && text.content.trim() && !seq.includes(text.thread_id)) seq.push(text.thread_id);
  return seq as ThreadId[];
}

export function threadCount(layers: ResolvedLayer[], text?: CustomText | null): number {
  return designThreads(layers, text).length;
}

export { MAX_THREADS_PER_DESIGN, threadLabel };
