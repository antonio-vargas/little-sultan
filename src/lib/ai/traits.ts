/**
 * Rasgos seleccionables para el diseño con IA (compartido cliente/servidor).
 * El servidor solo acepta valores de estas listas: el texto libre nunca llega al prompt.
 */
import type { Technique } from "../garments";

export const TRAIT_OPTIONS = {
  skin_tone: ["tez muy clara", "tez clara", "trigueña", "canela", "morena", "tez oscura"],
  eye_color: ["marrón", "negro", "miel", "verde", "azul", "gris"],
  hair_style: ["corto lacio", "ondulado", "rizado", "afro", "largo lacio", "con coletas", "rapado", "calvo"],
  hair_color: ["negro", "castaño oscuro", "castaño", "castaño claro", "rubio", "pelirrojo", "canoso"],
  build: ["delgado", "atlético", "regordete/tierno", "robusto"],
  skin_theme: [
    "armadura griega",
    "guerrero romano",
    "vikingo",
    "caballero medieval",
    "astronauta",
    "robot",
    "superhéroe",
    "mago",
    "pirata",
    "chef",
    "futbolista",
    "bombero",
    "dinosaurio",
    "león",
  ],
} as const;

export type TraitKey = keyof typeof TRAIT_OPTIONS;
export type Traits = { [K in TraitKey]: (typeof TRAIT_OPTIONS)[K][number] };

export const TRAIT_LABELS: Record<TraitKey, string> = {
  skin_tone: "Tono de piel",
  eye_color: "Color de ojos",
  hair_style: "Peinado",
  hair_color: "Color de cabello",
  build: "Contextura",
  skin_theme: "Atuendo",
};

export const DEFAULT_TRAITS: Traits = {
  hair_color: "castaño",
  hair_style: "ondulado",
  eye_color: "marrón",
  skin_tone: "tez clara",
  build: "regordete/tierno",
  skin_theme: "armadura griega",
};

/** Plantillas por técnica: el bordado limita a 10 hilos; la serigrafía a 6 tintas planas. */
const TEMPLATES: Record<Technique, string> = {
  BORDADO:
    "Ilustración estilo caricatura tierna de un bebé de cuerpo entero sentado, " +
    "con aspecto de bordado textil en hilo de colores limitados (máx. 10 colores). " +
    "Características: piel {skin_tone}, ojos {eye_color}, cabello {hair_style} de color {hair_color}, " +
    "contextura {build}. Atuendo: {skin_theme}. Fondo blanco puro sólido, bordes definidos, " +
    "ideal para ponchado de bordado.",
  SERIGRAFIA:
    "Ilustración estilo caricatura tierna de un bebé de cuerpo entero sentado, " +
    "con aspecto de serigrafía en tintas planas de colores limitados (máx. 6 colores), sin degradados. " +
    "Características: piel {skin_tone}, ojos {eye_color}, cabello {hair_style} de color {hair_color}, " +
    "contextura {build}. Atuendo: {skin_theme}. Fondo blanco puro sólido, bordes definidos, " +
    "ideal para separación de colores de serigrafía.",
};

export function buildPrompt(traits: Traits, technique: Technique): string {
  return TEMPLATES[technique].replace(/\{(\w+)\}/g, (_m, k: TraitKey) => traits[k]);
}

export const AI_ATTEMPTS_PER_GARMENT = 3;
export const AI_WINDOW_HOURS = 24;
