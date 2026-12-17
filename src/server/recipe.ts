import { prisma } from "./db";
import { ApiError, money } from "./http";
import { getManifest, TEXT_PRICE } from "./manifest";
import {
  recipeSchema,
  resolveLayers,
  designThreads,
  findAttr,
  skinRules,
  type AvatarRecipe,
  type CustomText,
  type Manifest,
} from "@/lib/avatar/engine";
import { contrastRatio, MIN_TEXT_CONTRAST, TEXT_THREADS, threadLabel, thread, MAX_THREADS_PER_DESIGN } from "@/lib/threads";
import type { EmbroideryZone, Size } from "@/lib/garments";

type Db = Pick<typeof prisma, "garmentSku" | "avatarLayerAsset">;

export interface PriceBreakdown {
  base: number;
  skin_extra: number;
  text_extra: number;
  /** Recargo por bordado/serigrafía del diseño IA (línea adulta) */
  technique_extra?: number;
  unit_price: number;
  currency: string;
}

/**
 * Motor de reglas del backend: valida la receta, re-resuelve las capas en servidor (ignorando las
 * enviadas por el cliente), verifica que cada asset exista, controla el límite de hilos y calcula precio.
 */
export async function validateRecipe(input: unknown, opts: { db?: Db; manifest?: Manifest } = {}) {
  const db = opts.db ?? prisma;
  const parsed = recipeSchema.parse(input);
  const manifest = opts.manifest ?? (await getManifest());
  const errors: { path: string; message: string }[] = [];
  const sel = {
    skin_tone: parsed.avatar.skin_tone,
    eye_color: parsed.avatar.eye_color,
    hair_style: parsed.avatar.hair_style,
    hair_color: parsed.avatar.hair_color,
    skin_theme: parsed.avatar.skin_theme,
  };

  const checks: [keyof Manifest["categories"], keyof typeof sel][] = [
    ["SKIN_TONE", "skin_tone"],
    ["EYE_COLOR", "eye_color"],
    ["HAIR_STYLE", "hair_style"],
    ["HAIR_COLOR", "hair_color"],
    ["SKIN_THEME", "skin_theme"],
  ];
  for (const [cat, key] of checks) {
    if (!findAttr(manifest, cat, sel[key])) errors.push({ path: `avatar.${key}`, message: `Opción no disponible: ${sel[key]}` });
  }

  const sku = await db.garmentSku.findUnique({ where: { skuCode: parsed.garment.sku_code }, include: { model: true } });
  if (!sku) errors.push({ path: "garment.sku_code", message: "SKU inexistente" });
  if (errors.length) throw new ApiError(422, "Receta inválida", errors);

  const zone = (sku!.model.embroideryZoneMm as unknown as EmbroideryZone).sizes[sku!.size as Size];

  const ct = parsed.custom_text;
  const text: CustomText = {
    enabled: ct.enabled && ct.content.trim().length > 0,
    content: ct.enabled ? ct.content.trim().replace(/\s+/g, " ") : "",
    font_style: ct.font_style,
    layout: ct.layout,
    thread_id: ct.thread_id,
  };
  if (text.enabled) {
    if (!(TEXT_THREADS as string[]).includes(text.thread_id)) {
      errors.push({ path: "custom_text.thread_id", message: "Hilo no permitido para texto" });
    } else if (contrastRatio(thread(text.thread_id).hex, sku!.colorHex) < MIN_TEXT_CONTRAST) {
      errors.push({ path: "custom_text.thread_id", message: "El hilo del nombre no contrasta con el color de la prenda" });
    } else {
      text.thread_code = threadLabel(text.thread_id);
    }
  }

  const layers = resolveLayers(manifest, sel, text);
  const keys = layers.filter((l) => l.z < 80).map((l) => l.asset);
  const assets = await db.avatarLayerAsset.findMany({ where: { assetKey: { in: keys }, isActive: true } });
  const missing = keys.filter((k) => !assets.some((a) => a.assetKey === k));
  if (missing.length) errors.push({ path: "avatar.resolved_layers", message: `Combinación sin asset de producción: ${missing.join(", ")}` });

  const threads = designThreads(layers, text);
  if (threads.length > MAX_THREADS_PER_DESIGN) {
    errors.push({ path: "avatar", message: `El diseño usa ${threads.length} hilos; el máximo es ${MAX_THREADS_PER_DESIGN}` });
  }
  if (errors.length) throw new ApiError(422, "Receta inválida", errors);

  const rules = skinRules(manifest, sel.skin_theme);
  const base = Number(sku!.model.basePrice);
  const skinExtra = rules.price_delta ?? 0;
  const textExtra = text.enabled ? TEXT_PRICE : 0;
  const price: PriceBreakdown = {
    base: money(base),
    skin_extra: money(skinExtra),
    text_extra: money(textExtra),
    unit_price: money(base + skinExtra + textExtra),
    currency: "PEN",
  };

  const recipe: AvatarRecipe = {
    recipe_version: "1.0",
    garment: {
      sku_code: sku!.skuCode,
      placement: (sku!.model.embroideryZoneMm as unknown as EmbroideryZone).placement,
      max_dimensions_mm: { width: zone.width_mm, height: zone.height_mm },
    },
    avatar: { ...sel, resolved_layers: layers },
    custom_text: text,
  };

  return { recipe, sku: sku!, zone, price, threads, assets, manifest, hairHidden: !!rules.hides_hair };
}
