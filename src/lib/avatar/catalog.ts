/**
 * Definición del catálogo artístico del configurador (SDD §3.2, MVP §9).
 * Fuente para sembrar avatar_attributes; en ejecución, el manifiesto se lee de la BD.
 */
import type { ThreadId } from "../threads";

export type Category = "SKIN_TONE" | "EYE_COLOR" | "HAIR_STYLE" | "HAIR_COLOR" | "SKIN_THEME";

export type HandsPose = "OPEN" | "SHIELD_GRIP" | "HOLD_ITEM";
export type HeadVariant = "SMILE" | "ZOMBIE";

export interface SkinRules {
  /** Casco cerrado: oculta todo el cabello y el selector (RF-06). */
  hides_hair?: boolean;
  /** Casco abierto: se usa la variante de cabello recortada; el casco va en Z-70 sobre el cabello. */
  hair_variant?: "HELMET_FIT";
  hands_pose: HandsPose;
  head_variant: HeadVariant;
  has_headgear: boolean;
  /** Hilos propios de la skin (además de la base compartida). */
  palette: ThreadId[];
  price_delta?: number;
  emoji?: string;
}

export interface AttributeDef {
  category: Category;
  code: string;
  displayName: string;
  group?: string;
  rules: Record<string, unknown>;
}

const tones: [string, string, ThreadId][] = [
  ["TONE_01_PORCELAIN", "Porcelana", "T_SKIN_01"],
  ["TONE_02_LIGHT", "Clara", "T_SKIN_02"],
  ["TONE_03_WHEAT", "Trigueña", "T_SKIN_03"],
  ["TONE_04_CINNAMON", "Canela", "T_SKIN_04"],
  ["TONE_05_BROWN", "Morena", "T_SKIN_05"],
  ["TONE_06_EBONY", "Ébano", "T_SKIN_06"],
];

const eyes: [string, string, ThreadId][] = [
  ["EYE_BROWN_DARK", "Marrón oscuro", "T_EYE_BROWN"],
  ["EYE_HONEY", "Miel", "T_EYE_HONEY"],
  ["EYE_GREEN", "Verde", "T_EYE_GREEN"],
  ["EYE_BLUE", "Azul", "T_EYE_BLUE"],
  ["EYE_GREY", "Gris", "T_EYE_GREY"],
];

const hairStyles: [string, string, boolean][] = [
  // [code, nombre, tiene volumen posterior]
  ["HAIR_BABY_FUZZ", "Pelusita de bebé", false],
  ["HAIR_STRAIGHT_SHORT", "Lacio corto", false],
  ["HAIR_WAVY_SHORT", "Ondulado", true],
  ["HAIR_CURLY_AFRO", "Rizado / afro", true],
  ["HAIR_BANGS", "Con flequillo", true],
  ["HAIR_PIGTAILS", "Coletas", true],
];

const hairColors: [string, string, ThreadId][] = [
  ["HAIR_BLACK", "Negro", "T_HAIR_BLACK"],
  ["HAIR_CHESTNUT_DARK", "Castaño oscuro", "T_HAIR_DARK"],
  ["HAIR_CHESTNUT_LIGHT", "Castaño claro", "T_HAIR_LIGHT"],
  ["HAIR_BLONDE", "Rubio", "T_HAIR_BLONDE"],
  ["HAIR_RED", "Pelirrojo", "T_HAIR_RED"],
];

const skins: [string, string, string, SkinRules][] = [
  ["SKIN_ROMAN_WARRIOR", "Guerrero romano", "Épico / Histórico",
    { hair_variant: "HELMET_FIT", hands_pose: "SHIELD_GRIP", head_variant: "SMILE", has_headgear: true, palette: ["T_RED", "T_GOLD", "T_BROWN", "T_OLIVE"], emoji: "🛡️" }],
  ["SKIN_GREEK_ARMOR", "Armadura griega", "Épico / Histórico",
    { hair_variant: "HELMET_FIT", hands_pose: "HOLD_ITEM", head_variant: "SMILE", has_headgear: true, palette: ["T_ROYAL", "T_GOLD", "T_BROWN"], emoji: "🏛️" }],
  ["SKIN_VIKING", "Vikingo", "Épico / Histórico",
    { hair_variant: "HELMET_FIT", hands_pose: "SHIELD_GRIP", head_variant: "SMILE", has_headgear: true, palette: ["T_BROWN", "T_SILVER", "T_GREY_DARK"], emoji: "🪓" }],
  ["SKIN_ASTRONAUT", "Astronauta", "Ciencia Ficción",
    { hides_hair: true, hands_pose: "OPEN", head_variant: "SMILE", has_headgear: true, palette: ["T_SILVER", "T_SKY", "T_RED", "T_ROYAL"], emoji: "🚀" }],
  ["SKIN_ROBOT", "Robot", "Ciencia Ficción",
    { hides_hair: true, hands_pose: "OPEN", head_variant: "SMILE", has_headgear: true, palette: ["T_SILVER", "T_GREY_DARK", "T_SKY", "T_RED"], emoji: "🤖" }],
  ["SKIN_ZOMBIE_FRIENDLY", "Zombi amigable", "Fantasía / Terror tierno",
    { hands_pose: "OPEN", head_variant: "ZOMBIE", has_headgear: false, palette: ["T_ZOMBIE", "T_PURPLE", "T_BROWN"], emoji: "🧟" }],
  ["SKIN_WIZARD", "Mago", "Fantasía / Terror tierno",
    { hair_variant: "HELMET_FIT", hands_pose: "HOLD_ITEM", head_variant: "SMILE", has_headgear: true, palette: ["T_PURPLE", "T_YELLOW", "T_BROWN"], emoji: "🪄" }],
  ["SKIN_SUPERHERO", "Superhéroe", "Fantasía / Terror tierno",
    { hands_pose: "HOLD_ITEM", head_variant: "SMILE", has_headgear: true, palette: ["T_ROYAL", "T_RED", "T_YELLOW"], emoji: "⚡" }],
  ["SKIN_LION", "León", "Animales / Oficios",
    { hides_hair: true, hands_pose: "OPEN", head_variant: "SMILE", has_headgear: true, palette: ["T_YELLOW", "T_ORANGE", "T_BROWN"], emoji: "🦁" }],
  ["SKIN_DINOSAUR", "Dinosaurio", "Animales / Oficios",
    { hides_hair: true, hands_pose: "OPEN", head_variant: "SMILE", has_headgear: true, palette: ["T_DINO", "T_LIME"], emoji: "🦖" }],
  ["SKIN_CHEF", "Chef", "Animales / Oficios",
    { hair_variant: "HELMET_FIT", hands_pose: "HOLD_ITEM", head_variant: "SMILE", has_headgear: true, palette: ["T_GREY_DARK", "T_RED", "T_BROWN"], emoji: "👨‍🍳" }],
];

export const ATTRIBUTE_DEFS: AttributeDef[] = [
  ...tones.map(([code, displayName, thread]) => ({ category: "SKIN_TONE" as const, code, displayName, rules: { thread } })),
  ...eyes.map(([code, displayName, thread]) => ({ category: "EYE_COLOR" as const, code, displayName, rules: { thread } })),
  ...hairStyles.map(([code, displayName, hasBack]) => ({ category: "HAIR_STYLE" as const, code, displayName, rules: { has_back: hasBack } })),
  ...hairColors.map(([code, displayName, thread]) => ({ category: "HAIR_COLOR" as const, code, displayName, rules: { thread } })),
  ...skins.map(([code, displayName, group, rules]) => ({ category: "SKIN_THEME" as const, code, displayName, group, rules: rules as unknown as Record<string, unknown> })),
];

/** Hilos presentes en todos los diseños (contorno café, brillos de ojo, rubor). */
export const BASE_THREADS: ThreadId[] = ["T_OUTLINE", "T_WHITE", "T_BLUSH"];
