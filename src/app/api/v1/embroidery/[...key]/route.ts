import { prisma } from "@/server/db";

/**
 * Sub-matrices de ponchado (.DST). Mientras el taller no cargue el archivo digitalizado real
 * (Wilcom), se sirve una plantilla DST válida (cabecera Tajima + fin de diseño) etiquetada con
 * la capa, para que el flujo de descarga funcione de punta a punta.
 */
function dstPlaceholder(label: string): Uint8Array {
  const f = (k: string, v: string) => `${k}:${v}\r`;
  let header =
    f("LA", label.slice(0, 16).padEnd(16, " ")) + f("ST", "1".padStart(7, " ")) + f("CO", "0".padStart(3, " ")) +
    f("+X", "0".padStart(5, " ")) + f("-X", "0".padStart(5, " ")) + f("+Y", "0".padStart(5, " ")) + f("-Y", "0".padStart(5, " ")) +
    f("AX", "+" + "0".padStart(5, " ")) + f("AY", "+" + "0".padStart(5, " ")) + f("MX", "+" + "0".padStart(5, " ")) +
    f("MY", "+" + "0".padStart(5, " ")) + f("PD", "******") + "\x1a";
  header = header.padEnd(512, " ");
  const out = new Uint8Array(515);
  for (let i = 0; i < 512; i++) out[i] = header.charCodeAt(i) & 0xff;
  out.set([0x00, 0x00, 0xf3], 512);
  return out;
}

export async function GET(_req: Request, ctx: { params: Promise<{ key: string[] }> }) {
  const { key } = await ctx.params;
  const path = key.join("/");
  const asset = await prisma.avatarLayerAsset.findFirst({ where: { embroideryFileUrl: `/api/v1/embroidery/${path}` } });
  if (!asset) return new Response("Not found", { status: 404 });
  const name = path.split("/").pop()!;
  return new Response(Buffer.from(dstPlaceholder(name.replace(/\.dst$/i, ""))), {
    headers: { "content-type": "application/octet-stream", "content-disposition": `attachment; filename="${name}"` },
  });
}
