import { getDesign } from "@/server/gemini";
import { getImage } from "@/server/storage";

export const dynamic = "force-dynamic";

/** Imagen del diseño (inmutable). CSP estricta por si el archivo es SVG. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await getDesign((await ctx.params).id);
  const data = g?.imageKey ? await getImage(g.imageKey) : null;
  if (!g || !data) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(data), {
    headers: {
      "content-type": g.mimeType ?? "image/png",
      "cache-control": "public, max-age=31536000, immutable",
      "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'",
      "x-content-type-options": "nosniff",
    },
  });
}
