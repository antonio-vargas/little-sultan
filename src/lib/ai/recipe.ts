import type { Technique } from "../garments";
import type { Traits } from "./traits";

/** Receta de un ítem con diseño generado por IA (línea adulta). El servidor la re-valida siempre. */
export interface AiDesignRecipe {
  recipe_version: "ai-1.0";
  kind: "AI_DESIGN";
  garment: { sku_code: string; technique: Technique; placement?: string; max_dimensions_mm?: { width: number; height: number } };
  design: { id: string; image_url?: string; traits?: Traits; prompt?: string };
}

export function isAiRecipe(r: unknown): r is AiDesignRecipe {
  return !!r && typeof r === "object" && (r as { kind?: string }).kind === "AI_DESIGN";
}
