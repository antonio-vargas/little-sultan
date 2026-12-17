"use client";
import { create } from "zustand";
import type { AvatarSelection, CustomText } from "@/lib/avatar/engine";

interface ConfiguratorState {
  selection: AvatarSelection;
  text: CustomText;
  colorCode: string;
  size: string;
  setAttr: (key: keyof AvatarSelection, value: string) => void;
  setText: (patch: Partial<CustomText>) => void;
  setColor: (code: string) => void;
  setSize: (size: string) => void;
  randomize: (options: Record<keyof AvatarSelection, string[]>) => void;
}

export const DEFAULT_SELECTION: AvatarSelection = {
  skin_tone: "TONE_02_LIGHT",
  eye_color: "EYE_BROWN_DARK",
  hair_style: "HAIR_WAVY_SHORT",
  hair_color: "HAIR_CHESTNUT_DARK",
  skin_theme: "SKIN_ROMAN_WARRIOR",
};

const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

export const useConfigurator = create<ConfiguratorState>()((set) => ({
  selection: DEFAULT_SELECTION,
  text: { enabled: false, content: "", font_style: "ROUNDED_BLOCK", layout: "STRAIGHT", thread_id: "T_NAVY" },
  colorCode: "BLANCO",
  size: "3-6M",
  setAttr: (key, value) => set((s) => ({ selection: { ...s.selection, [key]: value } })),
  setText: (patch) => set((s) => ({ text: { ...s.text, ...patch } })),
  setColor: (colorCode) => set({ colorCode }),
  setSize: (size) => set({ size }),
  randomize: (o) =>
    set({
      selection: {
        skin_tone: pick(o.skin_tone),
        eye_color: pick(o.eye_color),
        hair_style: pick(o.hair_style),
        hair_color: pick(o.hair_color),
        skin_theme: pick(o.skin_theme),
      },
    }),
}));
