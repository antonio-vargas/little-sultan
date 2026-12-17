"use client";
import { useSyncExternalStore } from "react";

const noop = () => () => {};

/** true solo en cliente tras hidratar (evita desajustes con el carrito persistido en localStorage). */
export function useHydrated(): boolean {
  return useSyncExternalStore(noop, () => true, () => false);
}
