import { garmentDocument, shapeForSlug, GARMENT_COLORS } from "@/lib/garments";

export async function GET(_req: Request, ctx: { params: Promise<{ slug: string; color: string }> }) {
  const { slug, color } = await ctx.params;
  const c = GARMENT_COLORS.find((g) => g.code === color.replace(/\.svg$/, ""));
  try {
    if (!c) throw new Error();
    return new Response(garmentDocument(shapeForSlug(slug), c.hex), {
      headers: { "content-type": "image/svg+xml", "cache-control": "public, max-age=31536000, immutable" },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
