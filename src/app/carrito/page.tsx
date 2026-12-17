"use client";
import { useHydrated } from "@/lib/useHydrated";
import Link from "next/link";
import { useCart } from "@/store/cart";
import { formatPrice } from "@/lib/format";

export default function CartPage() {
  const { items, setQty, remove } = useCart();
  const mounted = useHydrated();
  if (!mounted) return null;

  const subtotal = items.reduce((s, i) => s + i.price.unit_price * i.quantity, 0);

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="font-display text-3xl font-semibold">Tu carrito</h1>
      {items.length === 0 ? (
        <div className="mt-8 rounded-[var(--radius-blob)] bg-paper shadow-[var(--shadow-soft)] p-8 text-center">
          <p className="text-muted">Aún no has creado ningún diseño.</p>
          <Link href="/personalizar/body-manga-corta" className="mt-4 inline-block rounded-full bg-brand px-6 py-3 font-bold text-white">
            Crear mi avatar
          </Link>
        </div>
      ) : (
        <>
          <ul className="mt-6 space-y-3">
            {items.map((i) => (
              <li key={i.id} className="flex gap-3 rounded-[var(--radius-blob)] bg-paper shadow-[var(--shadow-soft)] p-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={i.thumbnail} alt="Miniatura del diseño" className="h-24 w-24 shrink-0 rounded-2xl bg-celeste/60 object-contain" />
                <div className="min-w-0 flex-1">
                  <p className="font-bold leading-tight">{i.label}</p>
                  <p className="truncate text-sm text-muted">{i.summary}</p>
                  <p className="mt-1 text-xs text-muted">
                    Base {formatPrice(i.price.base)}
                    {i.price.text_extra > 0 && ` + nombre ${formatPrice(i.price.text_extra)}`}
                    {!!i.price.technique_extra && ` + personalización ${formatPrice(i.price.technique_extra)}`}
                  </p>
                  <div className="mt-2 flex items-center gap-2">
                    <div className="flex items-center rounded-full border border-line">
                      <button type="button" className="h-8 w-8 font-bold" onClick={() => setQty(i.id, i.quantity - 1)} aria-label="Restar">−</button>
                      <span className="w-6 text-center text-sm font-bold">{i.quantity}</span>
                      <button type="button" className="h-8 w-8 font-bold" onClick={() => setQty(i.id, i.quantity + 1)} aria-label="Sumar">+</button>
                    </div>
                    <button type="button" onClick={() => remove(i.id)} className="text-xs font-semibold text-muted underline">Quitar</button>
                  </div>
                </div>
                <p className="font-extrabold">{formatPrice(i.price.unit_price * i.quantity)}</p>
              </li>
            ))}
          </ul>
          <div className="mt-6 rounded-[var(--radius-blob)] bg-paper shadow-[var(--shadow-soft)] p-4">
            <div className="flex justify-between text-lg font-extrabold">
              <span>Subtotal</span>
              <span>{formatPrice(subtotal)}</span>
            </div>
            <p className="text-xs text-muted">Envío calculado en el checkout. Cada prenda se borda bajo pedido (3 a 5 días hábiles).</p>
            <Link href="/checkout" className="mt-4 block rounded-full bg-brand py-3 text-center font-bold text-white hover:bg-brand-dark">
              Continuar al checkout
            </Link>
            <Link href="/#catalogo" className="mt-2 block text-center text-sm font-semibold text-muted underline">
              Seguir personalizando
            </Link>
          </div>
        </>
      )}
    </div>
  );
}
