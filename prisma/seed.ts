/* Siembra del catálogo MVP (SDD §9 "Estrategia de Lanzamiento") */
import { PrismaClient, type AttributeCategory } from "@prisma/client";
import { THREADS } from "../src/lib/threads";
import { ATTRIBUTE_DEFS, BASE_THREADS, type SkinRules } from "../src/lib/avatar/catalog";
import { GARMENT_MODELS, skuCode } from "../src/lib/garments";
import { renderLayerAsset } from "../src/lib/avatar/layers";

const prisma = new PrismaClient();

function codes(cat: string) {
  return ATTRIBUTE_DEFS.filter((a) => a.category === cat);
}

async function main() {
  // 1. Carta de hilos
  for (const t of Object.values(THREADS)) {
    await prisma.threadMapping.upsert({
      where: { threadId: t.id },
      update: { webHex: t.hex, brand: t.brand, threadCode: t.code, threadName: t.name },
      create: { threadId: t.id, webHex: t.hex, brand: t.brand, threadCode: t.code, threadName: t.name },
    });
  }

  // 2. Atributos del configurador
  let order = 0;
  for (const a of ATTRIBUTE_DEFS) {
    if (a.category === "SKIN_THEME") {
      const r = a.rules as unknown as SkinRules;
      const total = BASE_THREADS.length + 3 /* piel, iris, cabello */ + r.palette.length + 1; /* texto */
      if (total > 12) throw new Error(`La skin ${a.code} excede 12 hilos (${total})`);
    }
    await prisma.avatarAttribute.upsert({
      where: { code: a.code },
      update: { displayName: a.displayName, group: a.group, rulesJson: a.rules as object, sortOrder: order, category: a.category as AttributeCategory },
      create: { code: a.code, displayName: a.displayName, group: a.group, rulesJson: a.rules as object, sortOrder: order, category: a.category as AttributeCategory },
    });
    order++;
  }

  // 3. Assets de capas (combinaciones que activan cada sprite)
  const assets: { z: number; layer: string; key: string; ref: Record<string, string> }[] = [];
  const tones = codes("SKIN_TONE");
  const eyes = codes("EYE_COLOR");
  const hairStyles = codes("HAIR_STYLE");
  const hairColors = codes("HAIR_COLOR");
  const skins = codes("SKIN_THEME");

  for (const s of hairStyles) {
    for (const c of hairColors) {
      if (s.rules.has_back) assets.push({ z: 10, layer: "layer_hair_back", key: `hair_back/${s.code}__${c.code}.svg`, ref: { hair_style: s.code, hair_color: c.code } });
      for (const v of ["STD", "HELMET_FIT"]) {
        if (v === "HELMET_FIT" && s.code === "HAIR_BABY_FUZZ") continue;
        assets.push({ z: 60, layer: "layer_hair_front", key: `hair_front/${s.code}__${c.code}__${v}.svg`, ref: { hair_style: s.code, hair_color: c.code, variant: v } });
      }
    }
  }
  for (const sk of skins) {
    const r = sk.rules as unknown as SkinRules;
    for (const t of tones) assets.push({ z: 20, layer: "layer_skin_body", key: `skin_body/${sk.code}__${t.code}.svg`, ref: { skin_theme: sk.code, skin_tone: t.code } });
    if (r.has_headgear) assets.push({ z: 70, layer: "layer_skin_headgear", key: `skin_headgear/${sk.code}.svg`, ref: { skin_theme: sk.code } });
  }
  for (const t of tones) {
    for (const pose of ["OPEN", "SHIELD_GRIP", "HOLD_ITEM"]) assets.push({ z: 30, layer: "layer_hands", key: `hands/${t.code}__${pose}.svg`, ref: { skin_tone: t.code, hands_pose: pose } });
    for (const v of ["SMILE", "ZOMBIE"]) assets.push({ z: 40, layer: "layer_head_base", key: `head_base/${t.code}__${v}.svg`, ref: { skin_tone: t.code, head_variant: v } });
  }
  for (const e of eyes) assets.push({ z: 50, layer: "layer_eyes", key: `eyes/${e.code}.svg`, ref: { eye_color: e.code } });

  // Elimina claves de versiones anteriores del arte
  await prisma.avatarLayerAsset.deleteMany({ where: { assetKey: { notIn: assets.map((a) => a.key) } } });
  for (const a of assets) {
    renderLayerAsset(a.key); // valida que el arte exista
    const data = {
      zIndex: a.z,
      layerType: a.layer,
      attributeRefJson: a.ref,
      assetUrl: `/api/v1/assets/layers/${a.key}`,
      embroideryFileUrl: `/api/v1/embroidery/${a.key.replace(/\.svg$/, ".dst")}`,
    };
    await prisma.avatarLayerAsset.upsert({ where: { assetKey: a.key }, update: data, create: { assetKey: a.key, ...data } });
  }

  // 4. Prendas y SKUs lisos (MODELO-COLOR-TALLA)
  let seed = 7;
  const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  for (const [i, m] of GARMENT_MODELS.entries()) {
    const model = await prisma.garmentModel.upsert({
      where: { slug: m.slug },
      update: { name: m.name, basePrice: m.basePrice, fabricSpec: m.fabricSpec, description: m.description, isMvp: m.isMvp, sortOrder: i, embroideryZoneMm: m.zone as object },
      create: { slug: m.slug, name: m.name, basePrice: m.basePrice, fabricSpec: m.fabricSpec, description: m.description, isMvp: m.isMvp, sortOrder: i, embroideryZoneMm: m.zone as object },
    });
    for (const c of m.colors) {
      for (const s of m.sizes) {
        const code = skuCode(m.code, c.code, s);
        const stock = m.isMvp ? 10 + Math.floor(rnd() * 30) : Math.floor(rnd() * 15);
        await prisma.garmentSku.upsert({
          where: { skuCode: code },
          update: { colorName: c.name, colorHex: c.hex, mockupBaseUrl: `/api/v1/assets/mockups/${m.slug}/${c.code}.svg` },
          create: {
            modelId: model.id, skuCode: code, colorCode: c.code, colorName: c.name, colorHex: c.hex, size: s,
            stockQty: stock, mockupBaseUrl: `/api/v1/assets/mockups/${m.slug}/${c.code}.svg`,
          },
        });
      }
    }
  }

  console.log(`Seed OK: ${Object.keys(THREADS).length} hilos, ${ATTRIBUTE_DEFS.length} atributos, ${assets.length} assets, ${GARMENT_MODELS.reduce((n, m) => n + m.colors.length * m.sizes.length, 0)} SKUs`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
