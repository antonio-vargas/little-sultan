import { prisma } from "./db";
import {
  THREADS,
  textThreadsFor,
  TEXT_THREADS,
  MAX_THREADS_PER_DESIGN,
  thread,
} from "@/lib/threads";
import type { Manifest, ManifestAttribute } from "@/lib/avatar/engine";
import type { EmbroideryZone, GarmentShape, Technique } from "@/lib/garments";
import { GARMENT_MODELS } from "@/lib/garments";

export const TEXT_PRICE = 15;
export const SHIPPING_FLAT = 12;
export const CURRENCY = "PEN";

/** Árbol completo de opciones del configurador (GET /api/v1/configurator/manifest). */
export async function getManifest(): Promise<Manifest> {
  const attrs = await prisma.avatarAttribute.findMany({
    where: { isActive: true },
    orderBy: { sortOrder: "asc" },
  });
  const categories: Manifest["categories"] = {
    SKIN_TONE: [],
    EYE_COLOR: [],
    HAIR_STYLE: [],
    HAIR_COLOR: [],
    SKIN_THEME: [],
  };
  for (const a of attrs) {
    const rules = a.rulesJson as Record<string, unknown>;
    const item: ManifestAttribute = {
      code: a.code,
      displayName: a.displayName,
      group: a.group,
      rules,
    };
    if (typeof rules.thread === "string")
      item.swatchHex = thread(rules.thread).hex;
    categories[a.category].push(item);
  }
  return {
    version: "1.0",
    categories,
    textThreads: TEXT_THREADS.map((id) => ({
      id,
      hex: THREADS[id].hex,
      name: THREADS[id].name,
      code: THREADS[id].code,
    })),
    textPrice: TEXT_PRICE,
    layerBaseUrl: "/api/v1/assets/layers/",
    maxThreads: MAX_THREADS_PER_DESIGN,
  };
}

export interface CatalogSku {
  id: string;
  skuCode: string;
  colorCode: string;
  colorName: string;
  colorHex: string;
  size: string;
  available: number;
  mockupBaseUrl: string;
  textThreads: string[];
}

export interface CatalogGarment {
  id: string;
  slug: string;
  name: string;
  shape: GarmentShape;
  basePrice: number;
  fabricSpec: string;
  description: string;
  isMvp: boolean;
  embroideryZone: EmbroideryZone;
  line: "BEBE" | "ADULTO";
  sizes: string[];
  techniques: Technique[];
  techniquePrice: Partial<Record<Technique, number>>;
  skus: CatalogSku[];
}

/** Prendas, colores, tallas con stock y coordenadas del área de bordado (GET /api/v1/catalog/garments). */
export async function getCatalog(): Promise<CatalogGarment[]> {
  const models = await prisma.garmentModel.findMany({
    orderBy: { sortOrder: "asc" },
    include: { skus: { orderBy: [{ colorCode: "asc" }] } },
  });
  return models.map((m) => {
    const def = GARMENT_MODELS.find((g) => g.slug === m.slug);
    return {
      id: m.id,
      slug: m.slug,
      name: m.name,
      shape: def?.shape ?? "BODY_SS",
      line: def?.line ?? "BEBE",
      sizes: [...(def?.sizes ?? [])],
      techniques: def?.techniques ?? ["BORDADO"],
      techniquePrice: def?.techniquePrice ?? {},
      basePrice: Number(m.basePrice),
      fabricSpec: m.fabricSpec,
      description: m.description,
      isMvp: m.isMvp,
      embroideryZone: m.embroideryZoneMm as unknown as EmbroideryZone,
      skus: m.skus.map((s) => ({
        id: s.id,
        skuCode: s.skuCode,
        colorCode: s.colorCode,
        colorName: s.colorName,
        colorHex: s.colorHex,
        size: s.size,
        available: Math.max(0, s.stockQty - s.reservedQty),
        mockupBaseUrl: s.mockupBaseUrl,
        textThreads: textThreadsFor(s.colorHex),
      })),
    };
  });
}
