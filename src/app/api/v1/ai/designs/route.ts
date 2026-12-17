import { requireUser } from "@/server/auth";
import { generateDesign, listGallery, publicDesign } from "@/server/gemini";
import { handle, json } from "@/server/http";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/** GET /api/v1/ai/designs?technique=BORDADO&cursor=… — galería pública. */
export const GET = handle(async (req: Request) => {
  const q = new URL(req.url).searchParams;
  const t = q.get("technique");
  const technique = t === "BORDADO" || t === "SERIGRAFIA" ? t : undefined;
  return json(await listGallery({ technique, cursor: q.get("cursor") ?? undefined }));
});

/** POST /api/v1/ai/designs — requiere sesión; 3 intentos por prenda en 24 h. */
export const POST = handle(async (req: Request) => {
  const user = await requireUser();
  const body = await req.json().catch(() => null);
  const { design, cached, quota } = await generateDesign(user, body);
  return json({ design: publicDesign(design), cached, quota }, { status: cached ? 200 : 201 });
});
