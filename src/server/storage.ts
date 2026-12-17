import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

/**
 * Almacenamiento de objetos. En desarrollo usa ./storage; en producción se reemplaza por S3
 * manteniendo la misma interfaz (put/get por clave inmutable direccionada por contenido).
 */
const ROOT = path.join(process.cwd(), "storage");

export async function putRender(svg: string): Promise<{ key: string; url: string }> {
  const hash = createHash("sha256").update(svg).digest("hex").slice(0, 32);
  const key = `${hash}.svg`;
  const dir = path.join(ROOT, "renders");
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, key), svg, "utf8");
  return { key, url: `/api/v1/renders/${key}` };
}

export async function getRender(key: string): Promise<string | null> {
  if (!/^[a-f0-9]{32}\.svg$/.test(key)) return null;
  try {
    return await readFile(path.join(ROOT, "renders", key), "utf8");
  } catch {
    return null;
  }
}

const IMAGE_EXT: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/svg+xml": "svg" };

/** Imagen binaria (ilustraciones IA), direccionada por contenido. */
export async function putImage(data: Buffer, mimeType: string): Promise<string> {
  const ext = IMAGE_EXT[mimeType] ?? "png";
  const key = `${createHash("sha256").update(data).digest("hex").slice(0, 32)}.${ext}`;
  const dir = path.join(ROOT, "ai");
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, key), data);
  return key;
}

export async function getImage(key: string): Promise<Buffer | null> {
  if (!/^[a-f0-9]{32}\.(png|jpg|webp|svg)$/.test(key)) return null;
  try {
    return await readFile(path.join(ROOT, "ai", key));
  } catch {
    return null;
  }
}
