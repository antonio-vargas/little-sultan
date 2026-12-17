import { z } from "zod";
import { ApiError, money } from "./http";
import { prisma } from "./db";
import { getDesign } from "./gemini";
import type { PriceBreakdown } from "./recipe";
import type { AiDesignRecipe } from "@/lib/ai/recipe";
import type { Traits } from "@/lib/ai/traits";
import { GARMENT_MODELS, PLACEMENT_LABELS, TECHNIQUE_LABELS, type EmbroideryZone, type Placement, type Technique, type ZoneSize } from "@/lib/garments";
import { QA_CHECKLIST } from "./spec";

const aiRecipeSchema = z.object({
  recipe_version: z.literal("ai-1.0"),
  kind: z.literal("AI_DESIGN"),
  garment: z.object({ sku_code: z.string().min(3).max(40), technique: z.enum(["BORDADO", "SERIGRAFIA"]) }),
  design: z.object({ id: z.string().uuid() }),
});

/** Valida en servidor un ítem con diseño IA: SKU de la línea adulta, técnica admitida y diseño público terminado. */
export async function validateAiItem(input: unknown) {
  const parsed = aiRecipeSchema.parse(input);
  const sku = await prisma.garmentSku.findUnique({ where: { skuCode: parsed.garment.sku_code }, include: { model: true } });
  const def = sku && GARMENT_MODELS.find((g) => g.slug === sku.model.slug);
  if (!sku || !def || def.line !== "ADULTO") throw new ApiError(422, "Prenda no disponible para diseño con IA");
  const technique = parsed.garment.technique as Technique;
  if (!def.techniques.includes(technique)) throw new ApiError(422, `${def.name} no admite ${TECHNIQUE_LABELS[technique].toLowerCase()}`);
  const design = await getDesign(parsed.design.id);
  if (!design || design.status !== "DONE" || !design.isPublic) throw new ApiError(422, "El diseño elegido ya no está disponible");

  const zoneDef = sku.model.embroideryZoneMm as unknown as EmbroideryZone;
  const zone = zoneDef.sizes[sku.size];
  const extra = def.techniquePrice?.[technique] ?? 0;
  const base = Number(sku.model.basePrice);
  const price: PriceBreakdown = {
    base: money(base),
    skin_extra: 0,
    text_extra: 0,
    technique_extra: money(extra),
    unit_price: money(base + extra),
    currency: "PEN",
  };
  const imageUrl = `/api/v1/ai/designs/${design.id}/image`;
  const recipe: AiDesignRecipe = {
    recipe_version: "ai-1.0",
    kind: "AI_DESIGN",
    garment: { sku_code: sku.skuCode, technique, placement: zoneDef.placement, max_dimensions_mm: { width: zone.width_mm, height: zone.height_mm } },
    design: { id: design.id, image_url: imageUrl, traits: design.attributes as Traits, prompt: design.prompt },
  };
  return { kind: "AI" as const, recipe, sku, zone, price, previewUrl: imageUrl };
}

const STEPS: Record<Technique, string[]> = {
  BORDADO: [
    "Descargar la imagen original y ponchar en el software (p. ej. Wilcom) con máximo 10 hilos.",
    "Asignar a cada color el hilo Madeira Polyneon más cercano de la carta y anotar la secuencia de agujas.",
    "Aplicar compensación de tirón para tejido de punto; entretela desprendible en el reverso.",
    "Bordar una muestra en retazo del mismo color de prenda antes de la pieza final.",
  ],
  SERIGRAFIA: [
    "Descargar la imagen original y separar colores en tintas planas (máximo 6), sin degradados.",
    "Imprimir fotolitos e insolar una malla por color (120T recomendada).",
    "Prenda oscura: base blanca de plastisol antes de los colores.",
    "Curar a 160 °C y hacer prueba de lavado en retazo.",
  ],
};

/** Ficha técnica de un ítem con diseño IA: la imagen es la referencia para ponchado o separación de colores. */
export function buildAiSpec(i: {
  orderNumber: number;
  itemId: string;
  quantity: number;
  recipe: AiDesignRecipe;
  garment: { skuCode: string; modelName: string; colorName: string; colorHex: string; size: string; fabricSpec: string };
  zone: ZoneSize;
  isGift: boolean;
  giftMessage?: string | null;
}) {
  const technique = i.recipe.garment.technique;
  const placement = (i.recipe.garment.placement ?? "CENTER_CHEST") as Placement;
  const side = Math.min(i.zone.width_mm, i.zone.height_mm);
  return {
    spec_version: "ai-1.0",
    kind: "AI_DESIGN" as const,
    order_number: i.orderNumber,
    item_id: i.itemId,
    quantity: i.quantity,
    generated_at: new Date().toISOString(),
    technique,
    garment: {
      sku_code: i.garment.skuCode,
      pick_label: `${i.garment.modelName} ${i.garment.colorName} — Talla ${i.garment.size}`,
      fabric: i.garment.fabricSpec,
      color_hex: i.garment.colorHex,
    },
    placement: {
      position: placement,
      label: PLACEMENT_LABELS[placement],
      zone_mm: { width: i.zone.width_mm, height: i.zone.height_mm },
      anchor_mm: { x: i.zone.anchor_x_mm, y: i.zone.anchor_y_mm },
      design_size_mm: { width: side, height: side },
    },
    design: {
      id: i.recipe.design.id,
      image_url: i.recipe.design.image_url,
      traits: i.recipe.design.traits,
      prompt: i.recipe.design.prompt,
      max_colors: technique === "BORDADO" ? 10 : 6,
    },
    production_steps: STEPS[technique],
    gift: i.isGift ? { message: i.giftMessage ?? "" } : null,
    qa_checklist: QA_CHECKLIST.map((q) => q.label),
  };
}

export type AiManufacturingSpec = ReturnType<typeof buildAiSpec>;
