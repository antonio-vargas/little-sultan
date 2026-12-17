/**
 * Catálogo base de prendas lisas (SDD §3.1) y motor de simulación textil (mockup, RF-08).
 * Las coordenadas del área de bordado se definen en milímetros reales por talla (RF-02) y se
 * proyectan proporcionalmente sobre la ilustración de la prenda.
 */
/** Tallas de la línea bebé (configurador de avatar). */
export const SIZES = ["0-3M", "3-6M", "6-12M", "12-18M"] as const;
export const ADULT_SIZES = ["S", "M", "L", "XL"] as const;
/** Tallas de niño (años) + juvenil/adulto para la línea con diseño IA. */
export const KID_SIZES = ["4", "6", "8", "10", "12", "14"] as const;
export const YOUTH_SIZES = [...KID_SIZES, ...ADULT_SIZES] as const;
export const ONE_SIZE = ["UNICA"] as const;
export type Size = string;
export const SIZE_CODE: Record<string, string> = {
  "0-3M": "03M", "3-6M": "06M", "6-12M": "12M", "12-18M": "18M", UNICA: "U",
  "4": "T04", "6": "T06", "8": "T08", "10": "T10", "12": "T12", "14": "T14",
};
export const sizeLabel = (s: string) => (s === "UNICA" ? "Talla única" : /^\d+$/.test(s) ? `${s} años` : s);
export const isKidSize = (s: string) => /^\d+$/.test(s);

export const GARMENT_COLORS = [
  { code: "BLANCO", name: "Blanco Hueso", hex: "#F4EFE6" },
  { code: "ARENA", name: "Arena", hex: "#E3D3B8" },
  { code: "GRIS", name: "Gris Perla", hex: "#D3D7DB" },
  { code: "SALVIA", name: "Verde Salvia", hex: "#C3D1BC" },
  // Línea pastel infantil: tonos suaves, con contraste suficiente para hilos oscuros del nombre
  { code: "ROSA", name: "Rosa Cuarzo", hex: "#F6D7DE" },
  { code: "CELESTE", name: "Celeste Niebla", hex: "#D2E5F2" },
  { code: "MENTA", name: "Menta Suave", hex: "#D2ECDF" },
  { code: "LAVANDA", name: "Lavanda", hex: "#E3DBF1" },
] as const;

/** Colores de la línea adulta (polos, gorras, pantalones). */
export const ADULT_COLORS = [
  { code: "BLANCO", name: "Blanco", hex: "#F7F6F2" },
  { code: "NEGRO", name: "Negro", hex: "#26252B" },
  { code: "MARINO", name: "Azul Marino", hex: "#243A5E" },
  { code: "JASPE", name: "Gris Jaspe", hex: "#B9BCC0" },
  { code: "ARENA", name: "Arena", hex: "#D9C7A7" },
  { code: "OLIVO", name: "Verde Olivo", hex: "#5E6B45" },
] as const;

export type GarmentColor = { code: string; name: string; hex: string };

export type Technique = "BORDADO" | "SERIGRAFIA";
export const TECHNIQUE_LABELS: Record<Technique, string> = { BORDADO: "Bordado", SERIGRAFIA: "Serigrafía" };

export type Placement = "LEFT_CHEST" | "CENTER_CHEST" | "CAP_FRONT" | "LEFT_THIGH";
export const PLACEMENT_LABELS: Record<Placement, string> = {
  LEFT_CHEST: "Pecho izquierdo",
  CENTER_CHEST: "Pecho central",
  CAP_FRONT: "Panel frontal",
  LEFT_THIGH: "Muslo izquierdo",
};

export interface ZoneSize {
  width_mm: number;
  height_mm: number;
  /** Centro del área respecto al centro del escote; x positivo = derecha del observador (pecho izquierdo del bebé). */
  anchor_x_mm: number;
  anchor_y_mm: number;
  /** Ancho real de la prenda (pecho) para la proyección proporcional. */
  garment_width_mm: number;
}

export interface EmbroideryZone {
  placement: Placement;
  sizes: Record<string, ZoneSize>;
}

export type GarmentShape = "BODY_SS" | "BODY_LS" | "ROMPER" | "TEE" | "SWEAT" | "BIB" | "POLO" | "CAP" | "PANTS";

export interface GarmentModelDef {
  slug: string;
  code: string;
  name: string;
  shape: GarmentShape;
  basePrice: number;
  fabricSpec: string;
  description: string;
  isMvp: boolean;
  zone: EmbroideryZone;
  /** BEBE: configurador de avatar vectorial. ADULTO: diseño generado con IA. */
  line: "BEBE" | "ADULTO";
  sizes: readonly string[];
  colors: readonly GarmentColor[];
  techniques: Technique[];
  /** Recargo por personalización según técnica (línea adulta). */
  techniquePrice?: Partial<Record<Technique, number>>;
}

const widths: Record<Size, number> = { "0-3M": 200, "3-6M": 220, "6-12M": 240, "12-18M": 260 };

function zone(
  placement: Placement,
  dims: [number, number][],
  ax: number | number[],
  ay: number[],
  gw: Record<string, number> = widths,
  sizeList: readonly string[] = SIZES,
): EmbroideryZone {
  const sizes: Record<string, ZoneSize> = {};
  sizeList.forEach((s, i) => {
    sizes[s] = { width_mm: dims[i][0], height_mm: dims[i][1], anchor_x_mm: Array.isArray(ax) ? ax[i] : ax, anchor_y_mm: ay[i], garment_width_mm: gw[s] };
  });
  return { placement, sizes };
}

const BABY = { line: "BEBE" as const, sizes: SIZES, colors: GARMENT_COLORS, techniques: ["BORDADO"] as Technique[] };
const youthWidths = { "4": 320, "6": 340, "8": 360, "10": 380, "12": 400, "14": 430, S: 480, M: 510, L: 540, XL: 570 };

/** Diseño grande centrado en el pecho (bastidor 13×18 cm; ~55 % del ancho de la prenda). */
const chestCenter: [number, number][] = [[110, 115], [115, 120], [120, 125], [125, 130]];
const chestY = [92, 98, 104, 110];

export const GARMENT_MODELS: GarmentModelDef[] = [
  {
    slug: "body-manga-corta", code: "BODY-MC", name: "Body manga corta", shape: "BODY_SS", basePrice: 79,
    fabricSpec: "Algodón Pima 100% hipoalergénico, 180 g/m²", isMvp: true,
    ...BABY,
    description: "Body cruzado de manga corta con broches a presión en la entrepierna.",
    zone: zone("CENTER_CHEST", chestCenter, 0, chestY),
  },
  {
    slug: "body-manga-larga", code: "BODY-ML", name: "Body manga larga", shape: "BODY_LS", basePrice: 89,
    fabricSpec: "Algodón Pima 100% hipoalergénico, 180 g/m²", isMvp: true,
    ...BABY,
    description: "Body de manga larga con cuello americano y broches de fácil cambio.",
    zone: zone("CENTER_CHEST", chestCenter, 0, chestY),
  },
  {
    slug: "enterizo", code: "ENT", name: "Enterizo / Romper", shape: "ROMPER", basePrice: 99,
    fabricSpec: "Algodón Pima 100% interlock, 200 g/m²", isMvp: false,
    ...BABY,
    description: "Enterizo de manga larga con piernas completas.",
    zone: zone("CENTER_CHEST", chestCenter, 0, chestY),
  },
  {
    slug: "camiseta", code: "CAM", name: "Camiseta", shape: "TEE", basePrice: 69,
    fabricSpec: "Algodón Pima 100% jersey, 160 g/m²", isMvp: false,
    ...BABY,
    description: "Camiseta clásica de manga corta, cuello redondo.",
    zone: zone("CENTER_CHEST", chestCenter, 0, chestY),
  },
  {
    slug: "buzo-ligero", code: "BUZ", name: "Buzo ligero", shape: "SWEAT", basePrice: 119,
    fabricSpec: "Algodón Pima 100% french terry, 240 g/m²", isMvp: false,
    ...BABY,
    description: "Buzo ligero con puños y basta en rib.",
    zone: zone("CENTER_CHEST", chestCenter, 0, chestY),
  },
  {
    slug: "babero", code: "BAB", name: "Babero", shape: "BIB", basePrice: 49,
    fabricSpec: "Algodón Pima 100% doble capa con reverso impermeable", isMvp: false,
    ...BABY,
    description: "Babero bandana de doble capa con broche ajustable.",
    zone: zone("CENTER_CHEST", [[85, 85], [90, 90], [95, 95], [100, 100]], 0, [70, 72, 74, 76], {
      "0-3M": 190, "3-6M": 200, "6-12M": 210, "12-18M": 220,
    }),
  },
  // ---------------------------------------------------------------- línea adulta con diseño IA
  {
    slug: "polo", code: "POLO", name: "Polo clásico", shape: "POLO", basePrice: 59,
    fabricSpec: "Algodón Pima 100% jersey 30/1, 170 g/m²", isMvp: true,
    line: "ADULTO", sizes: YOUTH_SIZES, colors: ADULT_COLORS, techniques: ["BORDADO", "SERIGRAFIA"],
    techniquePrice: { BORDADO: 30, SERIGRAFIA: 18 },
    description: "Polo de cuello redondo en rib con tu personaje en el pecho. Tallas de 4 años a XL.",
    zone: zone(
      "CENTER_CHEST",
      [[140, 155], [150, 165], [160, 175], [170, 185], [180, 195], [190, 205], [200, 220], [210, 230], [220, 240], [230, 250]],
      0,
      [100, 106, 112, 120, 128, 136, 150, 155, 160, 165],
      youthWidths,
      YOUTH_SIZES,
    ),
  },
  {
    slug: "gorra", code: "GOR", name: "Gorra trucker", shape: "CAP", basePrice: 45,
    fabricSpec: "Frente de drill de algodón, malla posterior, cierre snapback", isMvp: true,
    line: "ADULTO", sizes: ONE_SIZE, colors: ADULT_COLORS, techniques: ["BORDADO"],
    techniquePrice: { BORDADO: 25 },
    description: "Gorra de 5 paneles con frente estructurado para bordado 3D.",
    zone: zone("CAP_FRONT", [[100, 58]], 0, [-6], { UNICA: 190 }, ONE_SIZE),
  },
  {
    slug: "pantalon", code: "PAN", name: "Pantalón jogger", shape: "PANTS", basePrice: 89,
    fabricSpec: "Algodón french terry 280 g/m², pretina con cordón", isMvp: false,
    line: "ADULTO", sizes: YOUTH_SIZES, colors: ADULT_COLORS, techniques: ["BORDADO", "SERIGRAFIA"],
    techniquePrice: { BORDADO: 30, SERIGRAFIA: 18 },
    description: "Jogger con puño en el tobillo y tu diseño en el muslo. Tallas de 4 años a XL.",
    zone: zone(
      "LEFT_THIGH",
      [[80, 88], [85, 93], [90, 98], [95, 104], [100, 110], [105, 115], [110, 120], [115, 125], [120, 130], [125, 135]],
      // Centro del muslo ≈ 29 % del ancho de pretina, en cada talla
      [72, 77, 81, 86, 90, 96, 105, 110, 116, 122],
      [150, 160, 172, 185, 196, 208, 220, 230, 240, 250],
      { "4": 250, "6": 265, "8": 280, "10": 295, "12": 310, "14": 330, S: 360, M: 380, L: 400, XL: 420 },
      YOUTH_SIZES,
    ),
  },
];

export function skuCode(modelCode: string, colorCode: string, size: Size): string {
  return `${modelCode}-${colorCode}-${SIZE_CODE[size] ?? size}`;
}

// ---------------------------------------------------------------- dibujo fotorrealista de prendas
interface ShapeGeometry {
  path: string;
  /** Dobladillos con costura recubierta (mangas, piernas, basta). */
  hems: string;
  /** Bandas de rib (puños, cintura): polígonos rellenos con canalé. */
  ribs?: string;
  /** Pliegues: sombras suaves y brillos dentro de la silueta. */
  folds: { dark: string; light: string };
  snaps: [number, number][];
  /** Detalles adicionales (traslape del cuello americano, placket…). */
  extra?: string;
  hanger: boolean;
  /** Dibuja escote en rib, interior y etiqueta (false en babero, gorra y pantalón). */
  neck?: boolean;
  ref: { x: number; y: number };
  widthPx: number;
}

const NECK = "M410 195 Q500 262 590 195";
const SHOULDERS_R = "C640 199 690 208 712 222";
const SHOULDERS_L = "C310 208 360 199 410 195";
const SS_RIGHT = `L824 318 L770 390 Q740 368 714 356`;
const SS_LEFT = `286 356 Q260 368 230 390 L176 318 L288 222`;
const LS_RIGHT = `C792 300 850 440 880 566 L814 598 C784 486 748 404 716 362`;
const LS_LEFT = `284 362 C252 404 216 486 186 598 L120 566 C150 440 208 300 288 222`;
const BODY_SIDES_BOTTOM =
  "C724 480 716 620 728 742 Q706 806 604 858 L576 904 L424 904 L396 858 Q294 806 272 742 C284 620 276 480";
const LAP = `<path d="M402 200 Q372 236 352 282 M598 200 Q628 236 648 282" fill="none" stroke="#000" stroke-opacity="0.12" stroke-width="5" stroke-linecap="round"/>`;

const SHAPES: Record<GarmentShape, ShapeGeometry> = {
  BODY_SS: {
    path: `${NECK} ${SHOULDERS_R} ${SS_RIGHT} ${BODY_SIDES_BOTTOM} ${SS_LEFT} ${SHOULDERS_L} Z`,
    hems: "M808 308 L756 376 M192 308 L244 376 M710 766 Q686 818 596 868 M290 766 Q314 818 404 868 M432 890 L568 890",
    folds: {
      dark: "M300 392 Q350 440 372 530 M700 392 Q650 440 628 530 M330 660 Q500 700 670 660 M420 820 Q500 800 580 820",
      light: "M320 620 Q500 655 680 620 M560 300 Q610 420 600 560",
    },
    snaps: [[456, 880], [500, 880], [544, 880]],
    extra: LAP,
    hanger: true,
    ref: { x: 500, y: 240 },
    widthPx: 440,
  },
  BODY_LS: {
    path: `${NECK} ${SHOULDERS_R} ${LS_RIGHT} ${BODY_SIDES_BOTTOM} ${LS_LEFT} ${SHOULDERS_L} Z`,
    hems: "M710 766 Q686 818 596 868 M290 766 Q314 818 404 868 M432 890 L568 890",
    ribs: "M868 534 L880 566 L814 598 L802 566 Z M132 534 L120 566 L186 598 L198 566 Z",
    folds: {
      dark: "M300 392 Q350 440 372 530 M700 392 Q650 440 628 530 M330 660 Q500 700 670 660 M790 420 Q820 480 830 540 M210 420 Q180 480 170 540",
      light: "M320 620 Q500 655 680 620 M560 300 Q610 420 600 560 M760 360 Q800 440 820 520",
    },
    snaps: [[456, 880], [500, 880], [544, 880]],
    extra: LAP,
    hanger: true,
    ref: { x: 500, y: 240 },
    widthPx: 440,
  },
  ROMPER: {
    path: `${NECK} ${SHOULDERS_R} ${LS_RIGHT} C724 480 716 640 728 760 C736 840 738 900 734 952 L566 952 Q552 870 520 836 L480 836 Q448 870 434 952 L266 952 C262 900 264 840 272 760 C284 640 276 480 ${LS_LEFT} ${SHOULDERS_L} Z`,
    hems: "",
    ribs: "M868 534 L880 566 L814 598 L802 566 Z M132 534 L120 566 L186 598 L198 566 Z M734 920 L734 952 L566 952 L562 920 Z M266 920 L266 952 L434 952 L438 920 Z",
    folds: {
      dark: "M300 392 Q350 440 372 530 M700 392 Q650 440 628 530 M330 690 Q500 720 670 690 M640 800 Q660 860 650 910 M360 800 Q340 860 350 910",
      light: "M320 640 Q500 670 680 640 M560 300 Q610 420 600 560",
    },
    snaps: [[500, 330], [500, 420], [500, 510], [500, 600], [500, 690], [500, 780]],
    extra: `<path d="M486 258 L486 830 M514 258 L514 830" stroke="#000" stroke-opacity="0.12" stroke-width="3" stroke-dasharray="6 5"/>`,
    hanger: true,
    ref: { x: 500, y: 240 },
    widthPx: 440,
  },
  TEE: {
    path: `${NECK} ${SHOULDERS_R} ${SS_RIGHT} C724 480 716 640 728 812 Q500 846 272 812 C284 640 276 480 ${SS_LEFT} ${SHOULDERS_L} Z`,
    hems: "M808 308 L756 376 M192 308 L244 376 M276 790 Q500 822 724 790",
    folds: {
      dark: "M300 392 Q350 440 372 530 M700 392 Q650 440 628 530 M330 660 Q500 700 670 660",
      light: "M320 620 Q500 655 680 620 M560 300 Q610 420 600 560",
    },
    snaps: [],
    hanger: true,
    ref: { x: 500, y: 240 },
    widthPx: 440,
  },
  SWEAT: {
    path: `${NECK} ${SHOULDERS_R} ${LS_RIGHT} C724 480 720 640 724 846 L276 846 C280 640 276 480 ${LS_LEFT} ${SHOULDERS_L} Z`,
    hems: "",
    ribs: "M868 534 L880 566 L814 598 L802 566 Z M132 534 L120 566 L186 598 L198 566 Z M276 796 L724 796 L724 846 L276 846 Z",
    folds: {
      dark: "M300 392 Q350 440 372 530 M700 392 Q650 440 628 530 M330 690 Q500 730 670 690 M790 420 Q820 480 830 540 M210 420 Q180 480 170 540",
      light: "M320 650 Q500 685 680 650 M560 300 Q610 420 600 560",
    },
    snaps: [],
    hanger: true,
    ref: { x: 500, y: 240 },
    widthPx: 440,
  },
  BIB: {
    path: "M330 300 Q250 330 250 520 Q250 820 500 842 Q750 820 750 520 Q750 330 670 300 Q640 362 500 366 Q360 362 330 300 Z",
    hems: "M268 520 Q268 802 500 822 Q732 802 732 520",
    folds: { dark: "M300 700 Q500 790 700 700", light: "M320 450 Q500 500 680 450" },
    snaps: [[430, 206]],
    extra: "",
    hanger: false,
    neck: false,
    ref: { x: 500, y: 366 },
    widthPx: 500,
  },
  POLO: {
    path: `${NECK} ${SHOULDERS_R} ${SS_RIGHT} C724 480 718 680 728 904 Q500 934 272 904 C282 680 276 480 ${SS_LEFT} ${SHOULDERS_L} Z`,
    hems: "M808 308 L756 376 M192 308 L244 376 M276 882 Q500 912 724 882",
    folds: {
      dark: "M300 392 Q350 440 372 560 M700 392 Q650 440 628 560 M330 700 Q500 740 670 700 M560 820 Q620 860 700 850",
      light: "M320 650 Q500 690 680 650 M560 300 Q610 420 600 600",
    },
    snaps: [],
    hanger: true,
    ref: { x: 500, y: 240 },
    widthPx: 440,
  },
  CAP: {
    path: "M196 640 C196 330 340 208 500 208 C660 208 804 330 804 640 Z M160 636 Q500 590 840 636 L858 706 Q500 768 142 706 Z",
    hems: "M178 664 Q500 622 822 664 M172 684 Q500 642 828 684",
    folds: { dark: "M250 600 Q290 400 420 262 M750 600 Q710 400 580 262 M200 700 Q500 740 800 700", light: "M410 300 Q500 262 590 300 M330 560 Q500 520 670 560" },
    snaps: [],
    extra:
      '<path d="M500 212 Q380 380 336 634 L196 640 C196 330 340 208 500 208 Z M500 212 Q620 380 664 634 L804 640 C804 330 660 208 500 208 Z" fill="url(#UID-mesh)"/>' +
      '<path d="M500 212 Q380 380 336 634 M500 212 Q620 380 664 634" fill="none" stroke="#000" stroke-opacity="0.22" stroke-width="5"/>' +
      '<path d="M494 222 Q376 386 330 634 M506 222 Q624 386 670 634" fill="none" stroke="#fff" stroke-opacity="0.3" stroke-width="2" stroke-dasharray="6 4"/>' +
      '<path d="M160 636 Q500 590 840 636 L858 706 Q500 768 142 706 Z" fill="#000" fill-opacity="0.1"/>',
    hanger: false,
    neck: false,
    ref: { x: 500, y: 430 },
    widthPx: 420,
  },
  PANTS: {
    path: "M294 128 L706 128 L712 200 C732 420 744 700 726 900 L728 952 L546 952 L548 900 C540 700 522 560 500 470 C478 560 460 700 452 900 L454 952 L272 952 L274 900 C256 700 268 420 288 200 Z",
    hems: "",
    ribs: "M294 128 L706 128 L710 190 L290 190 Z M726 900 L728 952 L546 952 L548 900 Z M274 900 L272 952 L454 952 L452 900 Z",
    folds: {
      dark: "M610 520 Q630 700 616 880 M390 520 Q370 700 384 880 M470 300 Q500 420 520 300 M640 860 Q600 880 560 870",
      light: "M660 300 Q690 600 668 850 M340 300 Q310 600 332 850",
    },
    snaps: [],
    extra:
      '<path d="M300 206 Q372 250 356 360 M700 206 Q628 250 644 360" fill="none" stroke="#000" stroke-opacity="0.2" stroke-width="4"/>' +
      '<path d="M500 192 L500 420 M500 420 Q472 410 470 300 L470 192" fill="none" stroke="#000" stroke-opacity="0.14" stroke-width="3" stroke-dasharray="6 4"/>' +
      '<path d="M484 172 Q470 250 452 300 M516 172 Q532 250 548 300" fill="none" stroke="#f4f1ea" stroke-width="7" stroke-linecap="round"/>' +
      '<path d="M484 172 Q470 250 452 300 M516 172 Q532 250 548 300" fill="none" stroke="#000" stroke-opacity="0.15" stroke-width="7" stroke-dasharray="2 4"/>' +
      '<rect x="444" y="296" width="14" height="26" rx="4" fill="#9aa0a6"/><rect x="541" y="296" width="14" height="26" rx="4" fill="#9aa0a6"/>' +
      '<circle cx="484" cy="168" r="7" fill="#c3c7cc" stroke="#7d8187"/><circle cx="516" cy="168" r="7" fill="#c3c7cc" stroke="#7d8187"/>',
    hanger: false,
    neck: false,
    ref: { x: 500, y: 190 },
    widthPx: 412,
  },
};

export function shade(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v + (amt < 0 ? v * amt : (255 - v) * amt))));
  const r = f((n >> 16) & 255);
  const g = f((n >> 8) & 255);
  const b = f(n & 255);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`;
}

/** Rectángulo (px en viewBox 1000×1000) del área de bordado para modelo + talla. */
export function embroideryRect(shape: GarmentShape, z: ZoneSize) {
  const g = SHAPES[shape];
  const ppm = g.widthPx / z.garment_width_mm;
  const w = z.width_mm * ppm;
  const h = z.height_mm * ppm;
  const cx = g.ref.x + z.anchor_x_mm * ppm;
  const cy = g.ref.y + z.anchor_y_mm * ppm;
  const side = Math.min(w, h);
  return {
    ppm,
    zone: { x: cx - w / 2, y: cy - h / 2, w, h },
    avatar: { x: cx - side / 2, y: cy - side / 2, size: side },
    center: { x: cx, y: cy },
  };
}

/** Texturas y luces compartidas: punto jersey, canalé, sombra de contacto, desenfoque de pliegues. */
export function garmentDefs(uid: string): string {
  return (
    `<pattern id="${uid}-knit" width="6" height="8" patternUnits="userSpaceOnUse">` +
    `<path d="M0 0 L3 4 L6 0 M0 4 L3 8 L6 4" fill="none" stroke="#000" stroke-opacity="0.07" stroke-width="1"/>` +
    `<path d="M0 1.5 L3 5.5 L6 1.5" fill="none" stroke="#fff" stroke-opacity="0.18" stroke-width="0.8"/></pattern>` +
    `<pattern id="${uid}-rib" width="7" height="7" patternUnits="userSpaceOnUse"><rect width="3" height="7" fill="#000" fill-opacity="0.09"/><rect x="3.5" width="1.4" height="7" fill="#fff" fill-opacity="0.2"/></pattern>` +
    `<linearGradient id="${uid}-light" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0.32"/><stop offset="0.45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.12"/></linearGradient>` +
    `<linearGradient id="${uid}-wood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e2b98a"/><stop offset="0.5" stop-color="#c8955f"/><stop offset="1" stop-color="#9c6b3e"/></linearGradient>` +
    `<linearGradient id="${uid}-metal" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4f4f4"/><stop offset="0.5" stop-color="#a9adb3"/><stop offset="1" stop-color="#6d7178"/></linearGradient>` +
    `<radialGradient id="${uid}-snap" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#ffffff"/><stop offset="0.55" stop-color="#c3c7cc"/><stop offset="1" stop-color="#80858c"/></radialGradient>` +
    `<pattern id="${uid}-mesh" width="9" height="9" patternUnits="userSpaceOnUse"><rect width="9" height="9" fill="#fff" fill-opacity="0.12"/><circle cx="4.5" cy="4.5" r="2.6" fill="#000" fill-opacity="0.3"/></pattern>` +
    `<filter id="${uid}-blur" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="14"/></filter>` +
    `<filter id="${uid}-shadow" x="-10%" y="-10%" width="120%" height="130%"><feDropShadow dx="4" dy="16" stdDeviation="14" flood-color="#3b2e4a" flood-opacity="0.2"/></filter>`
  );
}

export function garmentSvg(shape: GarmentShape, colorHex: string, uid: string): string {
  const g = SHAPES[shape];
  const seam = shade(colorHex, -0.22);
  const inside = shade(colorHex, -0.16);
  const clip = `${uid}-clip`;
  const out: string[] = [];

  // Gancho de madera y alambre (detrás de la prenda)
  if (g.hanger) {
    out.push(
      `<path d="M500 180 L500 118 Q500 66 542 66 Q584 68 582 106 Q580 128 560 130" fill="none" stroke="url(#${uid}-metal)" stroke-width="9" stroke-linecap="round"/>`,
      `<path d="M214 252 Q500 126 786 252" fill="none" stroke="#6b4423" stroke-width="32" stroke-linecap="round"/>`,
      `<path d="M214 252 Q500 126 786 252" fill="none" stroke="url(#${uid}-wood)" stroke-width="26" stroke-linecap="round"/>`,
      `<path d="M226 240 Q500 120 774 240" fill="none" stroke="#fff" stroke-opacity="0.35" stroke-width="4" stroke-linecap="round"/>`,
    );
  }

  const neck = g.neck !== false;
  // Interior de la espalda visible por el escote + etiqueta
  if (neck) {
    out.push(
      `<path d="M404 198 Q500 172 596 198 Q500 266 404 198 Z" fill="${inside}"/>`,
      `<path d="M404 198 Q500 172 596 198" fill="none" stroke="${shade(colorHex, -0.08)}" stroke-width="14" stroke-linecap="round"/>`,
      `<rect x="477" y="196" width="46" height="30" rx="2" fill="#fbfaf7" stroke="#d6d2ca" stroke-width="1.2"/>`,
      `<text x="500" y="210" font-family="Arial,sans-serif" font-size="8.5" fill="#6b6b6b" text-anchor="middle">ian</text>`,
      `<text x="500" y="220" font-family="Arial,sans-serif" font-size="7" fill="#8b8b8b" text-anchor="middle">Pima</text>`,
    );
  }

  // Silueta con sombra de contacto, color base y textura de punto
  out.push(
    `<clipPath id="${clip}"><path d="${g.path}"/></clipPath>`,
    `<path d="${g.path}" fill="${colorHex}" filter="url(#${uid}-shadow)"/>`,
    `<g clip-path="url(#${clip})">`,
    `<rect width="1000" height="1000" fill="url(#${uid}-knit)"/>`,
    `<rect width="1000" height="1000" fill="url(#${uid}-light)"/>`,
    // Volumen: oscurece los bordes hacia dentro y dibuja pliegues suaves
    `<path d="${g.path}" fill="none" stroke="#000" stroke-opacity="0.13" stroke-width="56" filter="url(#${uid}-blur)"/>`,
    `<path d="${g.folds.dark}" fill="none" stroke="#000" stroke-opacity="0.09" stroke-width="26" stroke-linecap="round" filter="url(#${uid}-blur)"/>`,
    `<path d="${g.folds.light}" fill="none" stroke="#fff" stroke-opacity="0.35" stroke-width="22" stroke-linecap="round" filter="url(#${uid}-blur)"/>`,
  );
  if (g.ribs) out.push(`<path d="${g.ribs}" fill="${shade(colorHex, -0.04)}"/>`, `<path d="${g.ribs}" fill="url(#${uid}-rib)"/>`);
  if (g.hems) {
    out.push(
      `<path d="${g.hems}" fill="none" stroke="#000" stroke-opacity="0.05" stroke-width="18" stroke-linecap="round"/>`,
      `<path d="${g.hems}" fill="none" stroke="${seam}" stroke-width="2.4" stroke-dasharray="6 4" stroke-linecap="round"/>`,
    );
  }
  out.push((g.extra ?? "").replaceAll("UID", uid), `</g>`);

  // Contorno suave de la tela
  out.push(`<path d="${g.path}" fill="none" stroke="${shade(colorHex, -0.12)}" stroke-width="2.5" stroke-linejoin="round"/>`);

  // Cuello en rib con costura recubierta
  if (neck) {
    out.push(
      `<path d="${NECK}" fill="none" stroke="${shade(colorHex, -0.05)}" stroke-width="20" stroke-linecap="round"/>`,
      `<path d="${NECK}" fill="none" stroke="${shade(colorHex, -0.25)}" stroke-opacity="0.45" stroke-width="20" stroke-dasharray="1.6 3.4"/>`,
      `<path d="M398 206 Q500 284 602 206" fill="none" stroke="${seam}" stroke-width="2.2" stroke-dasharray="5 4"/>`,
    );
  } else if (shape === "BIB") {
    out.push(
      `<path d="M330 300 Q345 222 420 202 M670 300 Q655 222 580 202" stroke="${shade(colorHex, -0.06)}" stroke-width="30" stroke-linecap="round" fill="none"/>`,
      `<path d="M330 300 Q345 222 420 202 M670 300 Q655 222 580 202" stroke="${seam}" stroke-width="2" stroke-dasharray="5 4" fill="none"/>`,
    );
  }

  if (shape === "CAP") {
    out.push(
      `<circle cx="500" cy="212" r="20" fill="${shade(colorHex, -0.06)}" stroke="${shade(colorHex, -0.3)}" stroke-width="2"/>`,
      ...[[300, 420], [700, 420]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="8" fill="none" stroke="${shade(colorHex, -0.3)}" stroke-width="3"/>`),
    );
  }
  // Broches metálicos
  for (const [x, y] of g.snaps) {
    out.push(
      `<circle cx="${x}" cy="${y + 2}" r="11" fill="#000" fill-opacity="0.18"/>`,
      `<circle cx="${x}" cy="${y}" r="10" fill="url(#${uid}-snap)" stroke="#7d8187" stroke-width="1"/>`,
      `<circle cx="${x}" cy="${y}" r="4" fill="none" stroke="#7d8187" stroke-width="1.2"/>`,
    );
  }
  return out.join("");
}

/** Documento SVG completo de la prenda lisa (sirve como mockup_base_url). */
export function garmentDocument(shape: GarmentShape, colorHex: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000"><defs>${garmentDefs("g")}</defs>${garmentSvg(shape, colorHex, "g")}</svg>`;
}

export function shapeForSlug(slug: string): GarmentShape {
  const m = GARMENT_MODELS.find((g) => g.slug === slug);
  if (!m) throw new Error(`Modelo desconocido: ${slug}`);
  return m.shape;
}
