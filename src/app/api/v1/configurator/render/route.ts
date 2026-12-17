import { handle, json } from "@/server/http";
import { validateRecipe } from "@/server/recipe";
import { putRender } from "@/server/storage";
import { composeAvatarSvg } from "@/lib/avatar/engine";

/** Valida la receta, compone el render maestro en servidor y calcula el precio exacto. */
export const POST = handle(async (req: Request) => {
  const v = await validateRecipe(await req.json());
  const svg = composeAvatarSvg(v.recipe.avatar.resolved_layers, v.recipe.custom_text, { uid: "r" });
  const { url } = await putRender(svg);
  return json({
    valid: true,
    recipe: v.recipe,
    price: v.price,
    thread_count: v.threads.length,
    threads: v.threads,
    preview_url: url,
    stock_available: Math.max(0, v.sku.stockQty - v.sku.reservedQty),
  });
});
