import type { AvatarRecipe } from "@/lib/avatar/engine";
import { layerArt } from "@/lib/avatar/layers";
import { thread } from "@/lib/threads";
import type { ZoneSize } from "@/lib/garments";

export const QA_CHECKLIST = [
  { id: "density", label: "Densidad de puntadas uniforme, sin fruncido" },
  { id: "jumps", label: "Hilos saltados y remates limpios" },
  { id: "backing", label: "Entretela suave (backing protector) aplicada en el reverso" },
  { id: "match", label: "Diseño coincide con la receta y la tarjeta de regalo" },
] as const;

export interface SpecInput {
  orderNumber: number;
  itemId: string;
  quantity: number;
  recipe: AvatarRecipe;
  garment: { skuCode: string; modelName: string; colorName: string; colorHex: string; size: string; fabricSpec: string };
  zone: ZoneSize;
  assets: { assetKey: string; embroideryFileUrl: string | null }[];
  attributeNames: Record<string, string>;
  previewUrl: string;
  isGift: boolean;
  giftMessage?: string | null;
}

/** Ficha Técnica de Producción / Hoja de Ruta (SDD §8.2). */
export function buildManufacturingSpec(i: SpecInput) {
  const layers = i.recipe.avatar.resolved_layers;
  const text = i.recipe.custom_text;
  const usage = new Map<string, string[]>();
  for (const l of layers) {
    if (l.z >= 80) continue;
    for (const t of layerArt(l.asset).threads) usage.set(t, [...(usage.get(t) ?? []), l.layer]);
  }
  // Orden de agujas: rellenos por Z ascendente, contorno café al final, texto último
  const order: string[] = [];
  for (const l of layers) {
    if (l.z >= 80) continue;
    for (const t of layerArt(l.asset).threads) if (!order.includes(t)) order.push(t);
  }
  if (order.includes("T_OUTLINE")) order.push(order.splice(order.indexOf("T_OUTLINE"), 1)[0]);
  if (text.enabled) {
    usage.set(text.thread_id, [...(usage.get(text.thread_id) ?? []), "layer_embroidery_text"]);
    if (!order.includes(text.thread_id)) order.push(text.thread_id);
  }

  const side = Math.min(i.zone.width_mm, i.zone.height_mm);
  const fileFor = (key: string) => i.assets.find((a) => a.assetKey === key)?.embroideryFileUrl ?? null;
  const skinLayers = layers.filter((l) => l.layer === "layer_skin_body" || l.layer === "layer_skin_headgear");
  const subLayers = layers.filter((l) => l.z < 80 && !skinLayers.includes(l));

  return {
    spec_version: "1.0",
    order_number: i.orderNumber,
    item_id: i.itemId,
    quantity: i.quantity,
    generated_at: new Date().toISOString(),
    garment: {
      sku_code: i.garment.skuCode,
      pick_label: `${i.garment.modelName} ${i.garment.colorName} — Talla ${i.garment.size}`,
      fabric: i.garment.fabricSpec,
      color_hex: i.garment.colorHex,
    },
    placement: {
      position: i.recipe.garment.placement,
      zone_mm: { width: i.zone.width_mm, height: i.zone.height_mm },
      anchor_from_neckline_center_mm: { x: i.zone.anchor_x_mm, y: i.zone.anchor_y_mm },
      design_size_mm: { width: side, height: side },
      avatar_size_mm: text.enabled ? Math.round(side * 0.82 * 10) / 10 : side,
    },
    avatar: {
      skin_tone: { code: i.recipe.avatar.skin_tone, name: i.attributeNames[i.recipe.avatar.skin_tone] },
      eye_color: { code: i.recipe.avatar.eye_color, name: i.attributeNames[i.recipe.avatar.eye_color] },
      hair_style: { code: i.recipe.avatar.hair_style, name: i.attributeNames[i.recipe.avatar.hair_style] },
      hair_color: { code: i.recipe.avatar.hair_color, name: i.attributeNames[i.recipe.avatar.hair_color] },
      skin_theme: { code: i.recipe.avatar.skin_theme, name: i.attributeNames[i.recipe.avatar.skin_theme] },
    },
    layers: layers.map((l) => ({ ...l, embroidery_file_url: l.z < 80 ? fileFor(l.asset) : null })),
    needles: order.map((id, idx) => {
      const t = thread(id);
      return { needle: idx + 1, thread_id: id, brand: t.brand, code: t.code, name: t.name, hex: t.hex, used_in: usage.get(id) ?? [] };
    }),
    embroidery_files: {
      base_matrix: skinLayers.map((l) => ({ layer: l.layer, url: fileFor(l.asset) })),
      sub_matrices: subLayers.map((l) => ({ layer: l.layer, url: fileFor(l.asset) })),
      merge_note: "Fusionar matriz base de skin + sub-matrices de cabeza/cabello en el software de ponchado (p. ej. Wilcom) aplicando pull compensation para tejido de punto de algodón.",
    },
    custom_text: text.enabled
      ? { content: text.content, font_style: text.font_style, layout: text.layout, thread_code: text.thread_code }
      : null,
    gift: i.isGift ? { message: i.giftMessage ?? "" } : null,
    qa_checklist: QA_CHECKLIST.map((q) => q.label),
    preview_url: i.previewUrl,
  };
}

export type ManufacturingSpec = ReturnType<typeof buildManufacturingSpec>;
