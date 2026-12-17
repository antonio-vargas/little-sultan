import { requireUser } from "@/server/auth";
import { getQuota } from "@/server/gemini";
import { handle, json } from "@/server/http";

export const dynamic = "force-dynamic";

/** GET /api/v1/ai/quota?garment=polo — intentos restantes del usuario para esa prenda. */
export const GET = handle(async (req: Request) => {
  const user = await requireUser();
  const garment = new URL(req.url).searchParams.get("garment") ?? "";
  return json(await getQuota(user.id, garment));
});
