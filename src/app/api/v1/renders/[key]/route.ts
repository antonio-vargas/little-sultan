import { getRender } from "@/server/storage";

export async function GET(_req: Request, ctx: { params: Promise<{ key: string }> }) {
  const { key } = await ctx.params;
  const svg = await getRender(key);
  if (!svg) return new Response("Not found", { status: 404 });
  return new Response(svg, { headers: { "content-type": "image/svg+xml", "cache-control": "public, max-age=31536000, immutable" } });
}
