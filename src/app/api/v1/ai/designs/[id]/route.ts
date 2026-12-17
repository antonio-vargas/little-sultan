import { getDesign, publicDesign } from "@/server/gemini";
import { ApiError, handle, json } from "@/server/http";

export const dynamic = "force-dynamic";

export const GET = handle(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const g = await getDesign((await ctx.params).id);
  if (!g || !g.isPublic) throw new ApiError(404, "Diseño no encontrado");
  return json(publicDesign(g));
});
