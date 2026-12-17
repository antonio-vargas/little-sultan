/**
 * Carta de hilos industriales (RNF "Fidelidad de Color").
 * Cada color visible en la interfaz se referencia SIEMPRE por threadId; nunca por un HEX libre.
 * La tabla thread_mappings de la BD se siembra desde aquí.
 *
 * IMPORTANTE: los códigos son de referencia para el MVP y deben validarse contra la carta
 * física Madeira Polyneon del taller antes de producir.
 */
export interface Thread {
  id: string;
  hex: string;
  brand: string;
  code: string;
  name: string;
}

const MP = "Madeira Polyneon";

export const THREADS = {
  // Base compartida por todos los diseños
  T_BLACK: { id: "T_BLACK", hex: "#1B1B1F", brand: MP, code: "1800", name: "Negro" },
  T_WHITE: { id: "T_WHITE", hex: "#FAFAF7", brand: MP, code: "1801", name: "Blanco" },
  T_OUTLINE: { id: "T_OUTLINE", hex: "#4A2C20", brand: MP, code: "1876", name: "Café Contorno" },
  // Acentos de la línea juvenil (marca bordable)
  T_VIOLET: { id: "T_VIOLET", hex: "#6D4AFF", brand: MP, code: "1880", name: "Violeta Eléctrico" },
  T_CORAL: { id: "T_CORAL", hex: "#FF6B57", brand: MP, code: "1879", name: "Coral" },
  T_ELECTRIC_LIME: { id: "T_ELECTRIC_LIME", hex: "#C8F55A", brand: MP, code: "1770", name: "Lima Eléctrico" },
  T_CYAN: { id: "T_CYAN", hex: "#4CC9F0", brand: MP, code: "1895", name: "Cielo Neón" },
  T_SUN: { id: "T_SUN", hex: "#FFD43B", brand: MP, code: "1967", name: "Amarillo Sol" },
  T_BLUSH: { id: "T_BLUSH", hex: "#F29AA6", brand: MP, code: "1815", name: "Rosa Rubor" },

  // Tonos de piel
  T_SKIN_01: { id: "T_SKIN_01", hex: "#FBE0CF", brand: MP, code: "1855", name: "Piel Porcelana" },
  T_SKIN_02: { id: "T_SKIN_02", hex: "#F3C9A5", brand: MP, code: "1923", name: "Piel Clara" },
  T_SKIN_03: { id: "T_SKIN_03", hex: "#E0AC7E", brand: MP, code: "1926", name: "Piel Trigueña" },
  T_SKIN_04: { id: "T_SKIN_04", hex: "#C68B59", brand: MP, code: "1858", name: "Piel Canela" },
  T_SKIN_05: { id: "T_SKIN_05", hex: "#8D5A3B", brand: MP, code: "1859", name: "Piel Morena" },
  T_SKIN_06: { id: "T_SKIN_06", hex: "#5C3A24", brand: MP, code: "1860", name: "Piel Ébano" },

  // Iris
  T_EYE_BROWN: { id: "T_EYE_BROWN", hex: "#4B2E1E", brand: MP, code: "1914", name: "Marrón Oscuro" },
  T_EYE_HONEY: { id: "T_EYE_HONEY", hex: "#B07A2A", brand: MP, code: "1955", name: "Miel" },
  T_EYE_GREEN: { id: "T_EYE_GREEN", hex: "#4E8B4A", brand: MP, code: "1849", name: "Verde Ojo" },
  T_EYE_BLUE: { id: "T_EYE_BLUE", hex: "#3C7DC4", brand: MP, code: "1975", name: "Azul Ojo" },
  T_EYE_GREY: { id: "T_EYE_GREY", hex: "#8A939B", brand: MP, code: "1918", name: "Gris Ojo" },

  // Cabello
  T_HAIR_BLACK: { id: "T_HAIR_BLACK", hex: "#2A2220", brand: MP, code: "1970", name: "Negro Azabache" },
  T_HAIR_DARK: { id: "T_HAIR_DARK", hex: "#4A2C1A", brand: MP, code: "1912", name: "Castaño Oscuro" },
  T_HAIR_LIGHT: { id: "T_HAIR_LIGHT", hex: "#8B5A2B", brand: MP, code: "1945", name: "Castaño Claro" },
  T_HAIR_BLONDE: { id: "T_HAIR_BLONDE", hex: "#E3BC5A", brand: MP, code: "1924", name: "Rubio Trigo" },
  T_HAIR_RED: { id: "T_HAIR_RED", hex: "#B5482A", brand: MP, code: "1921", name: "Pelirrojo Cobre" },

  // Paletas de skins
  T_RED: { id: "T_RED", hex: "#C0272D", brand: MP, code: "1747", name: "Rojo Romano" },
  T_GOLD: { id: "T_GOLD", hex: "#E0A526", brand: MP, code: "1824", name: "Oro Viejo" },
  T_BROWN: { id: "T_BROWN", hex: "#7A4A26", brand: MP, code: "1857", name: "Cuero" },
  T_SILVER: { id: "T_SILVER", hex: "#B8BEC6", brand: MP, code: "1812", name: "Plata Mate" },
  T_GREY_DARK: { id: "T_GREY_DARK", hex: "#5B6168", brand: MP, code: "1841", name: "Gris Acero" },
  T_NAVY: { id: "T_NAVY", hex: "#1F2F5C", brand: MP, code: "1843", name: "Azul Marino" },
  T_ROYAL: { id: "T_ROYAL", hex: "#2D5BD1", brand: MP, code: "1866", name: "Azul Rey" },
  T_SKY: { id: "T_SKY", hex: "#8EC9EE", brand: MP, code: "1932", name: "Celeste" },
  T_ZOMBIE: { id: "T_ZOMBIE", hex: "#9CC48A", brand: MP, code: "1749", name: "Verde Zombi" },
  T_PURPLE: { id: "T_PURPLE", hex: "#6A3FA0", brand: MP, code: "1922", name: "Púrpura Mago" },
  T_YELLOW: { id: "T_YELLOW", hex: "#F6D33C", brand: MP, code: "1968", name: "Amarillo Sol" },
  T_ORANGE: { id: "T_ORANGE", hex: "#E07A22", brand: MP, code: "1878", name: "Naranja Melena" },
  T_DINO: { id: "T_DINO", hex: "#4FA35A", brand: MP, code: "1751", name: "Verde Dino" },
  T_LIME: { id: "T_LIME", hex: "#C9E37A", brand: MP, code: "1796", name: "Verde Lima" },
  T_OLIVE: { id: "T_OLIVE", hex: "#6F8F3A", brand: MP, code: "1851", name: "Verde Olivo" },
  T_PINK: { id: "T_PINK", hex: "#E55A9B", brand: MP, code: "1909", name: "Fucsia" },

  // Línea pastel infantil (también son los colores de marca de la interfaz)
  T_BERRY: { id: "T_BERRY", hex: "#C2416B", brand: MP, code: "1819", name: "Frambuesa" },
  T_BABY_PINK: { id: "T_BABY_PINK", hex: "#F4B6C6", brand: MP, code: "1928", name: "Rosa Bebé" },
  T_BABY_BLUE: { id: "T_BABY_BLUE", hex: "#9CCBEA", brand: MP, code: "1847", name: "Celeste Bebé" },
  T_MINT: { id: "T_MINT", hex: "#9ED8BF", brand: MP, code: "1832", name: "Menta" },
  T_LAVENDER: { id: "T_LAVENDER", hex: "#C3AEE6", brand: MP, code: "1867", name: "Lavanda" },
  T_BUTTER: { id: "T_BUTTER", hex: "#FFD97A", brand: MP, code: "1966", name: "Amarillo Pollito" },
  T_PLUM: { id: "T_PLUM", hex: "#3B2E4A", brand: MP, code: "1874", name: "Ciruela" },
} as const satisfies Record<string, Thread>;

export type ThreadId = keyof typeof THREADS;

export function thread(id: string): Thread {
  const t = (THREADS as Record<string, Thread>)[id];
  if (!t) throw new Error(`Hilo desconocido: ${id}`);
  return t;
}

export function threadLabel(id: string): string {
  const t = thread(id);
  return `${t.brand.split(" ")[0].toUpperCase()}-${t.code}-${t.name.toUpperCase().replace(/\s+/g, "_")}`;
}

/** Hilos permitidos para el texto bordado (RF-07). */
export const TEXT_THREADS: ThreadId[] = [
  "T_PLUM",
  "T_NAVY",
  "T_BERRY",
  "T_ROYAL",
  "T_GREY_DARK",
  "T_BLACK",
  "T_RED",
  "T_PINK",
  "T_GOLD",
  "T_WHITE",
];

function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}

export function contrastRatio(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** Umbral mínimo de contraste entre hilo de texto y color de prenda. */
export const MIN_TEXT_CONTRAST = 2.2;

export function textThreadsFor(garmentHex: string): ThreadId[] {
  return TEXT_THREADS.filter((id) => contrastRatio(THREADS[id].hex, garmentHex) >= MIN_TEXT_CONTRAST);
}

/** Límite de colores por diseño (SDD RF-05: máquina multiaguja). */
export const MAX_THREADS_PER_DESIGN = 12;
