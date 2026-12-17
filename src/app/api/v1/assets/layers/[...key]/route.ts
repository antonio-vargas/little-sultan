import { renderLayerAsset, resolveSatin, satinDefs } from "@/lib/avatar/layers";

/** Sprite vectorial de una capa (CDN-friendly, caché inmutable — SDD §9). */
export async function GET(_req: Request, ctx: { params: Promise<{ key: string[] }> }) {
  const { key } = await ctx.params;
  try {
    const art = renderLayerAsset(key.join("/"));
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000"><defs>${satinDefs("l")}</defs>${resolveSatin(art.svg, "l", true)}</svg>`;
    return new Response(svg, {
      headers: { "content-type": "image/svg+xml", "cache-control": "public, max-age=31536000, immutable" },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
