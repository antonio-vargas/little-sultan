import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { get, put } from "@vercel/blob";

/**
 * Almacenamiento de objetos direccionado por contenido (la clave es el hash: inmutable).
 * - Con BLOB_READ_WRITE_TOKEN (Vercel): usa Vercel Blob. El disco de una función es efímero.
 * - Sin token: usa disco. Carpeta = STORAGE_DIR, o el volumen de Railway (RAILWAY_VOLUME_MOUNT_PATH),
 *   o ./storage en desarrollo. En servidores con disco efímero monta un volumen persistente.
 * Los archivos se sirven siempre por nuestras rutas (/api/v1/renders, /api/v1/ai/designs/:id/image)
 * con CSP estricta, por eso el almacén puede ser privado (BLOB_ACCESS="private", por defecto).
 */
const ROOT = process.env.STORAGE_DIR || process.env.RAILWAY_VOLUME_MOUNT_PATH || path.join(process.cwd(), "storage");
const blobEnabled = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN);
const access = () => (process.env.BLOB_ACCESS === "public" ? "public" : "private");

async function save(folder: string, key: string, data: Buffer | string, contentType: string) {
  if (blobEnabled()) {
    await put(`${folder}/${key}`, data, { access: access(), contentType, addRandomSuffix: false, allowOverwrite: true });
    return;
  }
  const dir = path.join(ROOT, folder);
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, key), data);
}

async function load(folder: string, key: string): Promise<Buffer | null> {
  try {
    if (blobEnabled()) {
      const res = await get(`${folder}/${key}`, { access: access() });
      if (!res?.stream) return null;
      return Buffer.from(await new Response(res.stream).arrayBuffer());
    }
    return await readFile(path.join(ROOT, folder, key));
  } catch {
    return null;
  }
}

export async function putRender(svg: string): Promise<{ key: string; url: string }> {
  const key = `${createHash("sha256").update(svg).digest("hex").slice(0, 32)}.svg`;
  await save("renders", key, svg, "image/svg+xml");
  return { key, url: `/api/v1/renders/${key}` };
}

export async function getRender(key: string): Promise<string | null> {
  if (!/^[a-f0-9]{32}\.svg$/.test(key)) return null;
  return (await load("renders", key))?.toString("utf8") ?? null;
}

const IMAGE_EXT: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/svg+xml": "svg" };

/** Imagen binaria (ilustraciones IA), direccionada por contenido. */
export async function putImage(data: Buffer, mimeType: string): Promise<string> {
  const ext = IMAGE_EXT[mimeType] ?? "png";
  const key = `${createHash("sha256").update(data).digest("hex").slice(0, 32)}.${ext}`;
  await save("ai", key, data, mimeType);
  return key;
}

export async function getImage(key: string): Promise<Buffer | null> {
  if (!/^[a-f0-9]{32}\.(png|jpg|webp|svg)$/.test(key)) return null;
  return load("ai", key);
}
