"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Svg } from "./Svg";
import { useCart } from "@/store/cart";
import { formatPrice } from "@/lib/format";
import { aiOverlaySvg, garmentLayerSvg } from "@/lib/mockup";
import { PLACEMENT_LABELS, sizeLabel, TECHNIQUE_LABELS, type Technique } from "@/lib/garments";
import { THEME_EMOJI, TRAIT_EMOJI, TRAIT_SWATCH } from "@/lib/ai/traitVisuals";
import { AI_ATTEMPTS_PER_GARMENT, DEFAULT_TRAITS, TRAIT_LABELS, TRAIT_OPTIONS, type TraitKey, type Traits } from "@/lib/ai/traits";
import type { AiDesignRecipe } from "@/lib/ai/recipe";
import type { CatalogGarment } from "@/server/manifest";

export interface DesignView {
  id: string;
  status: string;
  technique: Technique;
  traits: Traits;
  image_url: string | null;
  author: string | null;
}

export interface QuotaView {
  limit: number;
  used: number;
  remaining: number;
  next_release_at: string | Date | null;
}

const TRAIT_ORDER: TraitKey[] = ["skin_theme", "skin_tone", "eye_color", "hair_style", "hair_color", "build"];

const timeFmt = new Intl.DateTimeFormat("es-PE", { weekday: "short", hour: "2-digit", minute: "2-digit" });

export function AiDesigner({
  garments,
  user,
  initialSlug,
  initialDesign,
  initialQuota,
}: {
  garments: CatalogGarment[];
  user: { name: string } | null;
  initialSlug: string;
  initialDesign: DesignView | null;
  initialQuota: QuotaView | null;
}) {
  const router = useRouter();
  const addToCart = useCart((s) => s.add);
  const [slug, setSlug] = useState(initialSlug);
  const garment = garments.find((g) => g.slug === slug) ?? garments[0];
  const [technique, setTechnique] = useState<Technique>(
    initialDesign && garment.techniques.includes(initialDesign.technique) ? initialDesign.technique : garment.techniques[0],
  );
  const colors = useMemo(() => [...new Map(garment.skus.map((s) => [s.colorCode, s])).values()], [garment]);
  const [colorCode, setColorCode] = useState(colors[0]?.colorCode ?? "");
  const [size, setSize] = useState(garment.sizes[1] ?? garment.sizes[0]);
  const [traits, setTraits] = useState<Traits>(initialDesign?.traits ?? DEFAULT_TRAITS);
  const [design, setDesign] = useState<DesignView | null>(initialDesign);
  const [quotas, setQuotas] = useState<Record<string, QuotaView>>(initialQuota ? { [initialSlug]: initialQuota } : {});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "error" | "ok"; text: string } | null>(null);

  const quota = quotas[slug];
  const sku = garment.skus.find((s) => s.colorCode === colorCode && s.size === size) ?? garment.skus.find((s) => s.colorCode === colorCode);
  const zone = garment.embroideryZone.sizes[sku?.size ?? garment.sizes[0]];
  const extra = garment.techniquePrice[technique] ?? 0;
  const unitPrice = garment.basePrice + extra;

  // Cuota de la prenda elegida (solo con sesión)
  useEffect(() => {
    if (!user || quotas[slug]) return;
    let alive = true;
    fetch(`/api/v1/ai/quota?garment=${slug}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((q) => alive && q && setQuotas((m) => ({ ...m, [slug]: q })));
    return () => {
      alive = false;
    };
  }, [slug, user, quotas]);

  const changeGarment = (next: string) => {
    const g = garments.find((x) => x.slug === next);
    if (!g) return;
    setSlug(next);
    if (!g.techniques.includes(technique)) setTechnique(g.techniques[0]);
    if (!g.skus.some((s) => s.colorCode === colorCode)) setColorCode(g.skus[0]?.colorCode ?? "");
    if (!g.sizes.includes(size)) setSize(g.sizes[1] ?? g.sizes[0]);
    setMessage(null);
    router.replace(`/disenar?prenda=${next}${design ? `&diseno=${design.id}` : ""}`, { scroll: false });
  };

  const garmentMarkup = useMemo(() => garmentLayerSvg(garment.shape, sku?.colorHex ?? "#ffffff", "aig"), [garment.shape, sku?.colorHex]);
  const imageUrl = design?.image_url ?? null;
  const overlay = useMemo(
    () => (imageUrl && zone ? aiOverlaySvg({ shape: garment.shape, zone, imageUrl, technique, uid: "aio" }) : ""),
    [imageUrl, zone, garment.shape, technique],
  );

  async function generate() {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/v1/ai/designs", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ garment_slug: slug, technique, traits }),
      });
      const data = await res.json();
      if (res.status === 401) {
        setMessage({ tone: "error", text: "Tu sesión expiró. Vuelve a ingresar con Google." });
        return;
      }
      if (!res.ok) {
        const release = data.details?.next_release_at;
        setMessage({ tone: "error", text: release ? `${data.error} Tu próximo intento se libera el ${timeFmt.format(new Date(release))}.` : data.error });
        if (res.status === 429) setQuotas((m) => ({ ...m, [slug]: { limit: AI_ATTEMPTS_PER_GARMENT, used: AI_ATTEMPTS_PER_GARMENT, remaining: 0, next_release_at: release } }));
        return;
      }
      setDesign(data.design);
      setQuotas((m) => ({ ...m, [slug]: data.quota }));
      setMessage({ tone: "ok", text: data.cached ? "Este diseño ya existía en la galería: no gastaste un intento." : "¡Diseño listo! Ya aparece en la galería." });
      router.replace(`/disenar?prenda=${slug}&diseno=${data.design.id}`, { scroll: false });
    } catch {
      setMessage({ tone: "error", text: "No se pudo conectar. Revisa tu conexión e intenta de nuevo." });
    } finally {
      setBusy(false);
    }
  }

  function addItem() {
    if (!design?.image_url || !sku) return;
    const recipe: AiDesignRecipe = {
      recipe_version: "ai-1.0",
      kind: "AI_DESIGN",
      garment: { sku_code: sku.skuCode, technique },
      design: { id: design.id },
    };
    addToCart({
      skuCode: sku.skuCode,
      label: `${garment.name} · ${sku.colorName} · ${sizeLabel(sku.size)}`,
      recipe,
      thumbnail: design.image_url,
      price: { base: garment.basePrice, skin_extra: 0, text_extra: 0, technique_extra: extra, unit_price: unitPrice, currency: "PEN" },
      quantity: 1,
      summary: `${TECHNIQUE_LABELS[technique]} · ${design.traits.skin_theme}`,
    });
    router.push("/carrito");
  }

  const loginHref = `/api/v1/auth/google?next=${encodeURIComponent(`/disenar?prenda=${slug}`)}`;
  const outOfStock = !sku || sku.available <= 0;

  return (
    <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] gap-5 px-4 py-6 md:grid-cols-[minmax(0,1fr)_440px]">
      {/* Vista previa */}
      <section className="relative overflow-hidden rounded-[var(--radius-blob)] bg-gradient-to-b from-celeste/70 via-cream to-rosa/40 shadow-[var(--shadow-soft)] md:sticky md:top-20 md:h-[calc(100svh-7rem)]">
        <div className="relative mx-auto aspect-square max-h-full w-full">
          <Svg markup={garmentMarkup} className="absolute inset-0" />
          {overlay && <Svg markup={overlay} className="absolute inset-0" />}
          {!design && (
            <p className="absolute inset-x-6 bottom-6 rounded-2xl bg-paper/90 p-3 text-center text-sm font-semibold shadow-sm">
              Elige los rasgos y genera tu personaje, o toma uno de la <Link href="/galeria" className="text-brand underline">galería</Link>.
            </p>
          )}
          {busy && (
            <div className="absolute inset-0 grid place-items-center bg-cream/60 backdrop-blur-[2px]">
              <p className="animate-pulse rounded-full bg-paper px-5 py-3 font-bold shadow-[var(--shadow-soft)]">🎨 Creando tu diseño… (hasta 30 s)</p>
            </div>
          )}
        </div>
        {zone && (
          <span className="absolute left-3 top-3 rounded-full bg-paper/90 px-2.5 py-1 text-[11px] font-bold shadow-sm">
            {PLACEMENT_LABELS[garment.embroideryZone.placement]} · {zone.width_mm}×{zone.height_mm} mm · {TECHNIQUE_LABELS[technique]}
          </span>
        )}
      </section>

      {/* Panel */}
      <section className="space-y-5 rounded-[var(--radius-blob)] bg-paper p-5 shadow-[var(--shadow-soft)]">
        <div>
          <h1 className="font-display text-2xl font-semibold">Diseña con IA</h1>
          <p className="text-sm text-muted">Describe a la persona y la IA crea un personaje listo para {technique === "BORDADO" ? "bordar" : "estampar"}.</p>
        </div>

        <Field label="Prenda">
          <div className="grid grid-cols-3 gap-2">
            {garments.map((g) => (
              <button
                key={g.slug}
                type="button"
                onClick={() => changeGarment(g.slug)}
                className={`rounded-2xl border px-2 py-3 text-sm font-bold ${g.slug === slug ? "border-brand bg-rosa ring-2 ring-brand" : "border-line bg-paper hover:bg-rosa/40"}`}
              >
                {g.name}
                <span className="block text-[11px] font-semibold text-muted">desde {formatPrice(g.basePrice + Math.min(...g.techniques.map((t) => g.techniquePrice[t] ?? 0)))}</span>
              </button>
            ))}
          </div>
        </Field>

        <Field label="Técnica">
          <div className="flex gap-2">
            {(["BORDADO", "SERIGRAFIA"] as Technique[]).map((t) => {
              const ok = garment.techniques.includes(t);
              return (
                <button
                  key={t}
                  type="button"
                  disabled={!ok}
                  onClick={() => setTechnique(t)}
                  title={ok ? undefined : `No disponible en ${garment.name.toLowerCase()}`}
                  className={`flex-1 rounded-full border px-3 py-2 text-sm font-bold disabled:opacity-40 ${t === technique ? "border-brand bg-brand text-white" : "border-line"}`}
                >
                  {TECHNIQUE_LABELS[t]} {ok && `+${formatPrice(garment.techniquePrice[t] ?? 0)}`}
                </button>
              );
            })}
          </div>
        </Field>

        <Field label={`Color: ${sku?.colorName ?? ""}`}>
          <div className="flex flex-wrap gap-2.5">
            {colors.map((c) => (
              <button
                key={c.colorCode}
                type="button"
                onClick={() => setColorCode(c.colorCode)}
                aria-label={c.colorName}
                aria-pressed={c.colorCode === colorCode}
                className={`h-10 w-10 rounded-full border border-ink/20 ${c.colorCode === colorCode ? "ring-2 ring-brand ring-offset-2" : ""}`}
                style={{ background: c.colorHex }}
              />
            ))}
          </div>
        </Field>

        <Field label="Talla">
          <div className="flex flex-wrap gap-2">
            {garment.sizes.map((s) => {
              const st = garment.skus.find((k) => k.colorCode === colorCode && k.size === s);
              const out = !st || st.available <= 0;
              return (
                <button
                  key={s}
                  type="button"
                  disabled={out}
                  onClick={() => setSize(s)}
                  className={`min-w-14 rounded-2xl border px-3 py-2 text-sm font-bold disabled:opacity-40 ${s === sku?.size ? "border-brand bg-rosa ring-2 ring-brand" : "border-line"}`}
                >
                  {sizeLabel(s)}
                </button>
              );
            })}
          </div>
        </Field>

        <div className="space-y-3 rounded-3xl bg-cream p-4">
          <p className="text-xs font-extrabold uppercase tracking-wide text-muted">Rasgos de la persona</p>
          <div className="space-y-4">
            {TRAIT_ORDER.map((k) => {
              const swatch = TRAIT_SWATCH[k];
              const pick = (o: string) => setTraits((t) => ({ ...t, [k]: o }));
              return (
                <fieldset key={k} className="min-w-0">
                  <legend className="mb-1.5 text-sm font-extrabold">
                    <span aria-hidden>{TRAIT_EMOJI[k]} </span>
                    {TRAIT_LABELS[k]}: <span className="font-semibold text-muted">{traits[k]}</span>
                  </legend>
                  {k === "skin_theme" ? (
                    <div className="no-scrollbar -mx-4 flex snap-x gap-2 overflow-x-auto px-4 pb-1">
                      {TRAIT_OPTIONS.skin_theme.map((o) => {
                        const on = traits.skin_theme === o;
                        return (
                          <button
                            key={o}
                            type="button"
                            aria-pressed={on}
                            onClick={() => pick(o)}
                            className={`flex w-20 shrink-0 snap-start flex-col items-center rounded-2xl border-2 px-1 py-2 text-[11px] font-extrabold leading-tight transition ${on ? "border-ink bg-lima shadow-[2px_2px_0_0_var(--color-ink)]" : "border-transparent bg-paper hover:border-ink/20"}`}
                          >
                            <span className="text-2xl" aria-hidden>{THEME_EMOJI[o]}</span>
                            <span className="mt-1 first-letter:uppercase">{o}</span>
                          </button>
                        );
                      })}
                    </div>
                  ) : swatch ? (
                    <div className="flex flex-wrap gap-2">
                      {TRAIT_OPTIONS[k].map((o) => {
                        const on = traits[k] === o;
                        return (
                          <button
                            key={o}
                            type="button"
                            aria-pressed={on}
                            aria-label={o}
                            title={o}
                            onClick={() => pick(o)}
                            className={`h-9 w-9 rounded-full border-2 transition ${on ? "scale-110 border-ink ring-2 ring-brand ring-offset-2 ring-offset-cream" : "border-ink/15 hover:scale-105"}`}
                            style={{ background: swatch[o] }}
                          />
                        );
                      })}
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {TRAIT_OPTIONS[k].map((o) => {
                        const on = traits[k] === o;
                        return (
                          <button
                            key={o}
                            type="button"
                            aria-pressed={on}
                            onClick={() => pick(o)}
                            className={`rounded-full border-2 px-3 py-1.5 text-xs font-extrabold transition ${on ? "border-ink bg-cielo" : "border-transparent bg-paper hover:border-ink/20"}`}
                          >
                            {o}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </fieldset>
              );
            })}
          </div>

          {user ? (
            <>
              <button
                type="button"
                onClick={generate}
                disabled={busy || quota?.remaining === 0}
                className="w-full rounded-full bg-ink py-3 font-bold text-cream disabled:opacity-50"
              >
                {busy ? "Generando…" : "✨ Generar diseño"}
              </button>
              {quota && (
                <p className="text-center text-xs text-muted">
                  {quota.remaining > 0
                    ? `Te quedan ${quota.remaining} de ${quota.limit} intentos para ${garment.name.toLowerCase()} en 24 h.`
                    : "Sin intentos para esta prenda."}
                  {quota.next_release_at && quota.remaining < quota.limit && ` Se libera uno el ${timeFmt.format(new Date(quota.next_release_at))}.`}
                </p>
              )}
            </>
          ) : (
            <a href={loginHref} className="flex w-full items-center justify-center gap-2 rounded-full border border-line bg-paper py-3 font-bold hover:bg-rosa/40">
              <GoogleIcon /> Ingresa con Google para generar
            </a>
          )}
          {message && (
            <p role="status" className={`rounded-xl p-2 text-sm ${message.tone === "error" ? "bg-red-50 text-red-700" : "bg-menta/70"}`}>
              {message.text}
            </p>
          )}
        </div>

        {design && (
          <p className="text-xs text-muted">
            Diseño: {design.traits.skin_theme}
            {design.author && ` · creado por ${design.author}`}
            {design.technique !== technique && ` · generado para ${TECHNIQUE_LABELS[design.technique].toLowerCase()}`}
          </p>
        )}

        <div className="flex items-center justify-between gap-3 border-t border-line pt-4">
          <div>
            <p className="font-display text-2xl font-semibold">{formatPrice(unitPrice)}</p>
            <p className="text-xs text-muted">Prenda {formatPrice(garment.basePrice)} + {TECHNIQUE_LABELS[technique].toLowerCase()} {formatPrice(extra)}</p>
          </div>
          <button
            type="button"
            onClick={addItem}
            disabled={!design?.image_url || outOfStock}
            className="rounded-full bg-brand px-6 py-3 font-bold text-white hover:bg-brand-dark disabled:opacity-40"
          >
            {outOfStock ? "Agotado" : "Agregar al carrito"}
          </button>
        </div>
      </section>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-2 text-xs font-extrabold uppercase tracking-wide text-muted">{label}</p>
      {children}
    </div>
  );
}

export function GoogleIcon() {
  return (
    <svg viewBox="0 0 48 48" width="18" height="18" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}
