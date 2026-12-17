"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCart } from "@/store/cart";
import { useHydrated } from "@/lib/useHydrated";

const TABS = [
  { href: "/", label: "Inicio", icon: "M4 11 12 4l8 7v9h-5v-6H9v6H4z", match: (p: string) => p === "/" },
  { href: "/disenar", label: "Diseñar", icon: "M12 3l2.2 5.3L20 9l-4.4 3.8L17 19l-5-3-5 3 1.4-6.2L4 9l5.8-.7z", match: (p: string) => p.startsWith("/disenar") },
  { href: "/galeria", label: "Galería", icon: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z", match: (p: string) => p.startsWith("/galeria") },
  { href: "/personalizar/body-manga-corta", label: "Bebé", icon: "M12 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8zm-7 16c0-3.5 3-6 7-6s7 2.5 7 6", match: (p: string) => p.startsWith("/personalizar") },
  { href: "/carrito", label: "Carrito", icon: "M6 7h12l-1 13H7L6 7Zm3 0a3 3 0 0 1 6 0", match: (p: string) => p.startsWith("/carrito") || p.startsWith("/checkout") },
];

/** Barra inferior tipo app, solo en móvil. */
export function BottomNav() {
  const path = usePathname();
  const count = useCart((s) => s.items.reduce((n, i) => n + i.quantity, 0));
  const mounted = useHydrated();
  if (path.startsWith("/taller")) return null;
  return (
    <nav
      aria-label="Navegación principal"
      className="no-print fixed inset-x-3 bottom-[calc(0.6rem+env(safe-area-inset-bottom))] z-50 flex justify-around rounded-full border-2 border-ink bg-paper/95 px-1 py-1.5 shadow-[var(--shadow-pop)] backdrop-blur md:hidden"
    >
      {TABS.map((t) => {
        const active = t.match(path);
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={active ? "page" : undefined}
            className={`relative flex min-w-14 flex-col items-center rounded-full px-2 py-1 text-[10px] font-extrabold ${active ? "bg-brand text-white" : "text-ink"}`}
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" aria-hidden>
              <path d={t.icon} />
            </svg>
            {t.label}
            {t.href === "/carrito" && mounted && count > 0 && (
              <span className="absolute -top-1 right-1 grid h-4 min-w-4 place-items-center rounded-full bg-coral px-1 text-[10px] text-ink ring-2 ring-paper">{count}</span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
