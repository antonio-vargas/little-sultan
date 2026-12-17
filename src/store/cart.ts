"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { AvatarRecipe } from "@/lib/avatar/engine";
import type { AiDesignRecipe } from "@/lib/ai/recipe";
import type { PriceBreakdown } from "@/server/recipe";

export interface CartItem {
  id: string;
  skuCode: string;
  label: string;
  /** Receta JSON completa (RF-09) */
  recipe: AvatarRecipe | AiDesignRecipe;
  /** Miniatura: PNG generado en cliente (data URL) o URL de la imagen del diseño IA */
  thumbnail: string;
  price: PriceBreakdown;
  quantity: number;
  summary: string;
}

interface CartState {
  items: CartItem[];
  add: (item: Omit<CartItem, "id">) => void;
  setQty: (id: string, qty: number) => void;
  remove: (id: string) => void;
  clear: () => void;
}

export const useCart = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      add: (item) => set((s) => ({ items: [...s.items, { ...item, id: crypto.randomUUID() }] })),
      setQty: (id, qty) => set((s) => ({ items: s.items.map((i) => (i.id === id ? { ...i, quantity: Math.max(1, Math.min(5, qty)) } : i)) })),
      remove: (id) => set((s) => ({ items: s.items.filter((i) => i.id !== id) })),
      clear: () => set({ items: [] }),
    }),
    { name: "ianstore-cart", version: 1 },
  ),
);
