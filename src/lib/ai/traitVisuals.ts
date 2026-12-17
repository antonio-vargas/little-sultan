/** Apoyos visuales (emoji y muestras de color) para elegir rasgos tocando, sin listas desplegables. */
import type { TraitKey } from "./traits";

export const THEME_EMOJI: Record<string, string> = {
  "armadura griega": "🏛️",
  "guerrero romano": "🛡️",
  vikingo: "🪓",
  "caballero medieval": "🏰",
  astronauta: "🚀",
  robot: "🤖",
  superhéroe: "🦸",
  mago: "🪄",
  pirata: "🏴‍☠️",
  chef: "👨‍🍳",
  futbolista: "⚽",
  bombero: "🚒",
  dinosaurio: "🦖",
  león: "🦁",
};

export const TRAIT_SWATCH: Partial<Record<TraitKey, Record<string, string>>> = {
  skin_tone: {
    "tez muy clara": "#F8DCC8",
    "tez clara": "#EFC3A0",
    trigueña: "#D9A47A",
    canela: "#B97E52",
    morena: "#8C5A3A",
    "tez oscura": "#5A3826",
  },
  eye_color: { marrón: "#6B4226", negro: "#1F1B1A", miel: "#B5852F", verde: "#4E8A4A", azul: "#3D78C2", gris: "#8C949C" },
  hair_color: {
    negro: "#1F1B1A",
    "castaño oscuro": "#4A2E1E",
    castaño: "#6E4528",
    "castaño claro": "#9A6B43",
    rubio: "#E3C16F",
    pelirrojo: "#C05A2B",
    canoso: "#C9C9C9",
  },
};

export const TRAIT_EMOJI: Partial<Record<TraitKey, string>> = {
  skin_theme: "🎭",
  skin_tone: "🎨",
  eye_color: "👀",
  hair_style: "💇",
  hair_color: "🌈",
  build: "💪",
};
