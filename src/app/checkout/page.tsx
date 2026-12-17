"use client";
import { useHydrated } from "@/lib/useHydrated";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useCart } from "@/store/cart";
import { formatPrice } from "@/lib/format";

const SHIPPING = 12;

export default function CheckoutPage() {
  const router = useRouter();
  const { items, clear } = useCart();
  const mounted = useHydrated();
  const [isGift, setIsGift] = useState(false);
  const [hidePrices, setHidePrices] = useState(true);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  if (!mounted) return null;
  if (!items.length) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <p className="text-muted">Tu carrito está vacío.</p>
        <Link href="/" className="mt-4 inline-block font-bold text-brand underline">Ir al catálogo</Link>
      </div>
    );
  }
  const subtotal = items.reduce((s, i) => s + i.price.unit_price * i.quantity, 0);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrors([]);
    setBusy(true);
    const f = new FormData(e.currentTarget);
    const v = (k: string) => String(f.get(k) ?? "").trim();
    try {
      const res = await fetch("/api/v1/checkout/orders", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          customer: { email: v("email"), name: v("name"), phone: v("phone") },
          shipping: { recipient_name: v("recipient_name") || v("name"), address: v("address"), district: v("district"), city: v("city"), reference: v("reference") },
          gift: { is_gift: isGift, message: v("gift_message"), hide_prices: hidePrices },
          items: items.map((i) => ({ recipe: i.recipe, quantity: i.quantity })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrors([data.error, ...(data.details ?? []).map((d: { path?: string; message: string } | string) => (typeof d === "string" ? d : `${d.path ? d.path + ": " : ""}${d.message}`))]);
        return;
      }
      clear();
      router.push(data.payment.checkout_url);
    } catch (err) {
      setErrors([(err as Error).message]);
    } finally {
      setBusy(false);
    }
  }

  const input = "w-full rounded-2xl border border-line bg-paper px-4 py-3 outline-none focus:ring-2 focus:ring-brand/40";

  return (
    <form onSubmit={submit} className="mx-auto grid max-w-5xl gap-6 px-4 py-8 md:grid-cols-[1fr_340px]">
      <div className="space-y-6">
        <h1 className="font-display text-3xl font-semibold">Checkout</h1>
        <fieldset className="space-y-3">
          <legend className="mb-2 font-bold">Tus datos</legend>
          <input name="name" required minLength={2} placeholder="Nombre completo" className={input} autoComplete="name" />
          <div className="grid gap-3 sm:grid-cols-2">
            <input name="email" type="email" required placeholder="Email" className={input} autoComplete="email" />
            <input name="phone" required minLength={6} placeholder="Celular" className={input} autoComplete="tel" />
          </div>
        </fieldset>
        <fieldset className="space-y-3">
          <legend className="mb-2 font-bold">Envío</legend>
          <input name="recipient_name" placeholder="¿Quién recibe? (si es distinto)" className={input} />
          <input name="address" required minLength={5} placeholder="Dirección" className={input} autoComplete="street-address" />
          <div className="grid gap-3 sm:grid-cols-2">
            <input name="district" required placeholder="Distrito" className={input} />
            <input name="city" required placeholder="Ciudad" className={input} defaultValue="Lima" />
          </div>
          <input name="reference" placeholder="Referencia (opcional)" className={input} />
        </fieldset>

        <fieldset className="rounded-[var(--radius-blob)] bg-paper shadow-[var(--shadow-soft)] p-4">
          <label className="flex items-center justify-between gap-3">
            <span>
              <span className="block font-bold">🎁 Es un regalo</span>
              <span className="text-sm text-muted">Incluimos una tarjeta impresa con tu dedicatoria.</span>
            </span>
            <input type="checkbox" className="h-6 w-6 accent-brand" checked={isGift} onChange={(e) => setIsGift(e.target.checked)} />
          </label>
          {isGift && (
            <div className="mt-4 space-y-3">
              <textarea name="gift_message" maxLength={300} rows={4} placeholder="¡Bienvenido al mundo, pequeño guerrero! Con amor, la tía Ana." className={input} />
              <label className="flex items-center gap-2 text-sm font-semibold">
                <input type="checkbox" className="h-5 w-5 accent-brand" checked={hidePrices} onChange={(e) => setHidePrices(e.target.checked)} />
                Ocultar precios en la guía de remisión
              </label>
            </div>
          )}
        </fieldset>

        {errors.length > 0 && (
          <div className="rounded-2xl bg-red-50 p-3 text-sm text-red-700" role="alert">
            {errors.filter(Boolean).map((e, i) => <p key={i}>{e}</p>)}
          </div>
        )}
      </div>

      <aside className="h-fit space-y-3 rounded-[var(--radius-blob)] bg-paper shadow-[var(--shadow-soft)] p-4 md:sticky md:top-20">
        <h2 className="font-bold">Resumen</h2>
        {items.map((i) => (
          <div key={i.id} className="flex items-center gap-3 text-sm">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={i.thumbnail} alt="" className="h-12 w-12 rounded-xl bg-celeste/60" />
            <span className="flex-1 leading-tight">{i.label} ×{i.quantity}</span>
            <span className="font-bold">{formatPrice(i.price.unit_price * i.quantity)}</span>
          </div>
        ))}
        <div className="space-y-1 border-t border-line pt-3 text-sm">
          <div className="flex justify-between"><span>Subtotal</span><span>{formatPrice(subtotal)}</span></div>
          <div className="flex justify-between"><span>Envío</span><span>{formatPrice(SHIPPING)}</span></div>
          <div className="flex justify-between text-lg font-extrabold"><span>Total</span><span>{formatPrice(subtotal + SHIPPING)}</span></div>
        </div>
        <button disabled={busy} className="w-full rounded-full bg-brand py-3 font-bold text-white hover:bg-brand-dark disabled:opacity-50">
          {busy ? "Reservando stock…" : "Ir a pagar"}
        </button>
        <p className="text-center text-[11px] text-muted">Reservamos tu prenda por 30 minutos mientras pagas.</p>
      </aside>
    </form>
  );
}
