import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Fredoka, Nunito } from "next/font/google";
import "./globals.css";
import { CartLink } from "@/components/CartLink";
import { Logo } from "@/components/Logo";
import { UserMenu } from "@/components/UserMenu";
import { BottomNav } from "@/components/BottomNav";

const TICKER = ["🧵 Bordado a máquina", "🎨 Serigrafía a todo color", "✨ Tu personaje creado con IA", "👕 Polos, gorras y joggers", "🍼 Línea bebé en algodón Pima", "🚚 Listo en 3 a 5 días hábiles"];

const fredoka = Fredoka({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--font-fredoka", display: "swap" });
const nunito = Nunito({ subsets: ["latin"], weight: ["400", "600", "700", "800"], variable: "--font-nunito", display: "swap" });

export const metadata: Metadata = {
  title: "Little Sultan · Ropa personalizada con bordado y serigrafía",
  description: "Polos, gorras y joggers para niños y jóvenes con tu personaje creado con IA, y ropa de bebé con avatar bordado.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#fff8f1" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={`${fredoka.variable} ${nunito.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <div className="no-print overflow-hidden bg-ink py-1.5 text-xs font-bold text-cream" aria-label="Novedades">
          <div className="marquee gap-8 pr-8" aria-hidden>
            {[...TICKER, ...TICKER].map((t, i) => (
              <span key={i} className="whitespace-nowrap">{t} <span className="ml-8 text-lima">●</span></span>
            ))}
          </div>
          <span className="sr-only">{TICKER.join(". ")}</span>
        </div>
        <header className="no-print sticky top-0 z-40 border-b border-line bg-cream/90 backdrop-blur">
          <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
            <Link href="/" aria-label="Little Sultan, inicio">
              <Logo eager />
            </Link>
            <nav className="flex items-center gap-1 text-sm font-bold">
              <Link href="/disenar" className="hidden rounded-full px-3 py-2 hover:bg-lima md:inline-block">Niños y jóvenes</Link>
              <Link href="/#bebe" className="hidden rounded-full px-3 py-2 hover:bg-rosa md:inline-block">Bebé</Link>
              <Link href="/galeria" className="hidden rounded-full px-3 py-2 hover:bg-cielo/60 md:inline-block">Galería</Link>
              <UserMenu />
              <span className="hidden md:block"><CartLink /></span>
            </nav>
          </div>
        </header>
        <main className="flex-1">{children}</main>
        <BottomNav />
        <footer className="no-print mt-10 bg-lima/40">
          <div className="stitch-line" />
          <div className="mx-auto grid max-w-6xl gap-6 px-4 py-8 text-sm sm:grid-cols-3">
            <div>
              <Logo />
              <p className="mt-2 text-muted">Ropa con tu personaje: bordada o en serigrafía, para bebés, niños y jóvenes.</p>
            </div>
            <ul className="space-y-1 text-muted">
              <li>✔ Algodón Pima y french terry</li>
              <li>✔ Bordado o serigrafía bajo pedido</li>
              <li>✔ Tallas de 0 meses a XL</li>
            </ul>
            <p className="text-muted sm:text-right">
              <Link href="/taller" className="font-bold underline">Acceso taller</Link>
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
