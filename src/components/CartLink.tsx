"use client";
import { useHydrated } from "@/lib/useHydrated";
import Link from "next/link";
import { useCart } from "@/store/cart";

export function CartLink() {
  const count = useCart((s) => s.items.reduce((n, i) => n + i.quantity, 0));
  const mounted = useHydrated();
  return (
    <Link href="/carrito" className="relative ml-1 flex items-center gap-1.5 rounded-full bg-ink px-4 py-2 text-cream hover:bg-ink/85">
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M6 7h12l-1 13H7L6 7Z" />
        <path d="M9 7a3 3 0 0 1 6 0" />
      </svg>
      <span className="hidden sm:inline">Carrito</span>
      {mounted && count > 0 && (
        <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-brand px-1 text-[11px] text-white ring-2 ring-cream">
          {count}
        </span>
      )}
      <span className="sr-only">{mounted ? `${count} productos` : ""}</span>
    </Link>
  );
}
