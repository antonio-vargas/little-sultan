"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  composeAvatarSvg,
  designThreads,
  hairSelectable,
  resolveLayers,
  TEXT_REGEX,
  type AvatarRecipe,
  type AvatarSelection,
  type Manifest,
  type ManifestAttribute,
} from "@/lib/avatar/engine";
import type { SkinRules } from "@/lib/avatar/catalog";
import { embroideryLayerSvg, garmentLayerSvg, mockupSvg, zoneCenterPct } from "@/lib/mockup";
import { THREADS, thread } from "@/lib/threads";
import { formatPrice } from "@/lib/format";
import type { CatalogGarment } from "@/server/manifest";
import { PLACEMENT_LABELS, type Size } from "@/lib/garments";
import { Svg } from "./Svg";
import { useConfigurator } from "@/store/configurator";
import { useCart } from "@/store/cart";

type Tab = "prenda" | "piel" | "ojos" | "cabello" | "atuendo" | "nombre";
const TABS: { id: Tab; label: string }[] = [
  { id: "prenda", label: "Prenda" },
  { id: "atuendo", label: "Atuendo" },
  { id: "piel", label: "Piel" },
  { id: "ojos", label: "Ojos" },
  { id: "cabello", label: "Cabello" },
  { id: "nombre", label: "Nombre" },
];

async function svgToPng(svg: string, size = 320): Promise<string> {
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  try {
    const img = new Image();
    img.width = size;
    img.height = size;
    await new Promise<void>((res, rej) => {
      img.onload = () => res();
      img.onerror = () => rej(new Error("No se pudo rasterizar la miniatura"));
      img.src = url;
    });
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fbf7f2";
    ctx.fillRect(0, 0, size, size);
    ctx.drawImage(img, 0, 0, size, size);
    return canvas.toDataURL("image/png");
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function Configurator({
  garment,
  models,
  manifest,
  initialColor,
  initialSize,
  initialSkin,
}: {
  garment: CatalogGarment;
  models: { slug: string; name: string }[];
  manifest: Manifest;
  initialColor?: string;
  initialSize?: string;
  initialSkin?: string;
}) {
  const router = useRouter();
  const addToCart = useCart((s) => s.add);
  const { selection, text, colorCode, size, setAttr, setText, setColor, setSize, randomize } = useConfigurator();
  const [tab, setTab] = useState<Tab>("atuendo");
  const [zoom, setZoom] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  // RNF rendimiento: tiempo desde el cambio de estado hasta el pintado del nuevo avatar
  const changeAt = useRef(0);
  const [renderMs, setRenderMs] = useState<number | null>(null);
  useEffect(() => useConfigurator.subscribe(() => (changeAt.current = performance.now())), []);

  const colors = useMemo(() => {
    const seen = new Map<string, { code: string; name: string; hex: string }>();
    for (const s of garment.skus) if (!seen.has(s.colorCode)) seen.set(s.colorCode, { code: s.colorCode, name: s.colorName, hex: s.colorHex });
    return [...seen.values()];
  }, [garment]);
  const sizes = Object.keys(garment.embroideryZone.sizes);

  // Inicialización desde la URL (una sola vez por prenda)
  useEffect(() => {
    if (initialColor && colors.some((c) => c.code === initialColor)) setColor(initialColor);
    else if (!colors.some((c) => c.code === useConfigurator.getState().colorCode)) setColor(colors[0].code);
    if (initialSize && sizes.includes(initialSize)) setSize(initialSize);
    if (initialSkin && manifest.categories.SKIN_THEME.some((s) => s.code === initialSkin)) setAttr("skin_theme", initialSkin);
    changeAt.current = 0; // la carga inicial no cuenta como interacción
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [garment.slug]);

  const sku = garment.skus.find((s) => s.colorCode === colorCode && s.size === size) ?? garment.skus[0];
  const zone = garment.embroideryZone.sizes[sku.size as Size];
  const hairOk = hairSelectable(manifest, selection.skin_theme);
  const skin = manifest.categories.SKIN_THEME.find((s) => s.code === selection.skin_theme)!;
  const skinRules = skin.rules as unknown as SkinRules;

  // El hilo del nombre debe contrastar con la prenda: si deja de ser válido, se elige otro
  useEffect(() => {
    if (!sku.textThreads.includes(text.thread_id) && sku.textThreads.length) setText({ thread_id: sku.textThreads[0] });
  }, [sku.textThreads, text.thread_id, setText]);

  const textValid = !text.enabled || text.content.trim() === "" || TEXT_REGEX.test(text.content);
  const effectiveText = text.enabled && text.content.trim() && textValid ? text : null;

  const { layers, markup } = useMemo(() => {
    const layers = resolveLayers(manifest, selection, effectiveText);
    const markup = embroideryLayerSvg({ shape: garment.shape, zone, layers, text: effectiveText, uid: "cfg", showZone: zoom });
    return { layers, markup };
  }, [manifest, selection, effectiveText, garment.shape, zone, zoom]);
  const garmentMarkup = useMemo(() => garmentLayerSvg(garment.shape, sku.colorHex, "cfgg"), [garment.shape, sku.colorHex]);

  useEffect(() => {
    if (!changeAt.current) return;
    const id = requestAnimationFrame(() => setRenderMs(performance.now() - changeAt.current));
    return () => cancelAnimationFrame(id);
  }, [markup]);

  const threads = designThreads(layers, effectiveText);
  const textExtra = effectiveText ? manifest.textPrice : 0;
  const price = garment.basePrice + (skinRules.price_delta ?? 0) + textExtra;
  const origin = zoneCenterPct(garment.shape, zone);

  const optionsFor = (cat: keyof Manifest["categories"]) => manifest.categories[cat].map((a) => a.code);

  async function handleAdd() {
    setErrors([]);
    if (!textValid) {
      setTab("nombre");
      setErrors(["Revisa el nombre: solo letras, máximo 12."]);
      return;
    }
    if (sku.available <= 0) {
      setErrors(["Esta combinación de color y talla está agotada."]);
      return;
    }
    setBusy(true);
    try {
      const recipe: AvatarRecipe = {
        recipe_version: "1.0",
        garment: {
          sku_code: sku.skuCode,
          placement: garment.embroideryZone.placement,
          max_dimensions_mm: { width: zone.width_mm, height: zone.height_mm },
        },
        avatar: { ...selection, resolved_layers: layers },
        custom_text: effectiveText ?? { ...text, enabled: false, content: "" },
      };
      const res = await fetch("/api/v1/configurator/render", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(recipe),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrors([data.error, ...(data.details ?? []).map((d: { message: string } | string) => (typeof d === "string" ? d : d.message))]);
        return;
      }
      const thumbnail = await svgToPng(mockupSvg({ shape: garment.shape, colorHex: sku.colorHex, zone, layers, text: effectiveText, uid: "thumb" }));
      addToCart({
        skuCode: sku.skuCode,
        label: `${garment.name} · ${sku.colorName} · ${sku.size}`,
        recipe: data.recipe,
        thumbnail,
        price: data.price,
        quantity: 1,
        summary: [skin.displayName, effectiveText ? `“${effectiveText.content}”` : null].filter(Boolean).join(" · "),
      });
      router.push("/carrito");
    } catch (e) {
      setErrors([(e as Error).message]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto flex max-w-6xl flex-col md:h-[calc(100svh-5.25rem)] md:flex-row md:gap-5 md:p-5">
      {/* Vista previa: mitad superior en móvil */}
      <section className="sticky top-14 z-20 h-[48svh] shrink-0 border-b border-line bg-cream bg-gradient-to-b from-celeste/70 via-cream to-rosa/40 md:static md:h-full md:flex-1 md:rounded-[var(--radius-blob)] md:border-0 md:shadow-[var(--shadow-soft)]">
        <div className="relative h-full w-full overflow-hidden">
          <div
            className="h-full w-full transition-transform duration-300 ease-out"
            style={{ transform: zoom ? "scale(2.5)" : "none", transformOrigin: `${origin.x}% ${origin.y}%` }}
          >
            <div className="relative mx-auto aspect-square h-full max-w-full">
              <Svg markup={garmentMarkup} className="absolute inset-0" />
              <Svg markup={markup} className="absolute inset-0" />
            </div>
          </div>
          <div className="absolute left-3 top-3 flex flex-col gap-1 text-[11px] font-bold">
            <span className="rounded-full bg-paper/90 px-2.5 py-1 shadow-sm">
              {PLACEMENT_LABELS[garment.embroideryZone.placement]} · {zone.width_mm}×{zone.height_mm} mm
            </span>
            <span className={`rounded-full px-2 py-1 shadow-sm ${threads.length > manifest.maxThreads ? "bg-red-100 text-red-700" : "bg-paper/90"}`}>
              🧵 {threads.length}/{manifest.maxThreads} hilos
            </span>
          </div>
          <div className="absolute bottom-3 right-3 flex gap-2">
            <button
              type="button"
              onClick={() => randomize({ skin_tone: optionsFor("SKIN_TONE"), eye_color: optionsFor("EYE_COLOR"), hair_style: optionsFor("HAIR_STYLE"), hair_color: optionsFor("HAIR_COLOR"), skin_theme: optionsFor("SKIN_THEME") })}
              className="rounded-full bg-paper px-3 py-2 text-sm font-bold shadow-[var(--shadow-soft)] active:scale-95"
              aria-label="Avatar aleatorio"
            >
              🎲
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => !z)}
              className={`rounded-full px-4 py-2 text-sm font-bold shadow-[var(--shadow-soft)] active:scale-95 ${zoom ? "bg-ink text-cream" : "bg-paper"}`}
              aria-pressed={zoom}
            >
              🔍 {zoom ? "Alejar" : "Lupa 2.5×"}
            </button>
          </div>
          <span className="absolute bottom-3 left-3 rounded bg-black/5 px-1.5 py-0.5 font-mono text-[10px] text-muted" title="Tiempo de composición local">
            {renderMs === null ? "—" : `${renderMs.toFixed(0)} ms`}
          </span>
        </div>
      </section>

      {/* Controles táctiles: mitad inferior en móvil */}
      <section className="flex min-h-0 flex-col md:w-[440px] md:overflow-hidden md:rounded-[var(--radius-blob)] md:bg-paper md:shadow-[var(--shadow-soft)]">
        <div className="px-4 pt-3">
          <div className="flex items-center justify-between gap-2">
            <select
              value={garment.slug}
              onChange={(e) => router.push(`/personalizar/${e.target.value}?color=${colorCode}&talla=${size}`)}
              className="rounded-full bg-lavanda px-4 py-2 font-display text-base font-semibold"
              aria-label="Modelo de prenda"
            >
              {models.map((m) => (
                <option key={m.slug} value={m.slug}>{m.name}</option>
              ))}
            </select>
            <span className="text-xs text-muted">SKU {sku.skuCode}</span>
          </div>
        </div>
        <nav className="no-scrollbar sticky top-[calc(48svh+3.5rem)] z-10 flex gap-1 overflow-x-auto border-b border-line bg-cream px-3 py-2 md:static md:bg-paper">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-bold ${tab === t.id ? "bg-brand text-white shadow-sm" : "text-muted hover:bg-rosa/60"}`}
            >
              {t.label}
              {t.id === "cabello" && !hairOk && " 🔒"}
            </button>
          ))}
        </nav>

        <div className="flex-1 px-4 py-4 pb-48 md:overflow-y-auto md:pb-4">
          {tab === "prenda" && (
            <div className="space-y-5">
              <Field label={`Color: ${sku.colorName}`}>
                <div className="flex flex-wrap gap-3">
                  {colors.map((c) => (
                    <Swatch key={c.code} hex={c.hex} label={c.name} active={c.code === colorCode} onClick={() => setColor(c.code)} big />
                  ))}
                </div>
              </Field>
              <Field label="Talla">
                <div className="grid grid-cols-4 gap-2">
                  {sizes.map((s) => {
                    const st = garment.skus.find((k) => k.colorCode === colorCode && k.size === s);
                    const out = !st || st.available <= 0;
                    return (
                      <button
                        key={s}
                        type="button"
                        disabled={out}
                        onClick={() => setSize(s)}
                        className={`rounded-2xl border py-3 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-40 ${s === size ? "border-brand bg-rosa ring-2 ring-brand" : "border-line bg-paper"}`}
                      >
                        {s}
                        <span className="block text-[10px] font-semibold opacity-70">{out ? "Agotado" : `${st!.available} disp.`}</span>
                      </button>
                    );
                  })}
                </div>
              </Field>
              <p className="rounded-2xl bg-menta/60 p-3 text-xs">
                {garment.fabricSpec}. Área máxima de bordado en talla {sku.size}: <b>{zone.width_mm} × {zone.height_mm} mm</b>, a {zone.anchor_y_mm} mm bajo el escote.
              </p>
            </div>
          )}

          {tab === "atuendo" && (
            <OptionGrid
              items={manifest.categories.SKIN_THEME}
              grouped
              value={selection.skin_theme}
              onPick={(c) => setAttr("skin_theme", c)}
              preview={(a) => ({ ...selection, skin_theme: a.code })}
              manifest={manifest}
            />
          )}

          {tab === "piel" && (
            <SwatchRow items={manifest.categories.SKIN_TONE} value={selection.skin_tone} onPick={(c) => setAttr("skin_tone", c)} note="Se aplica al rostro, orejas y manos." />
          )}

          {tab === "ojos" && <SwatchRow items={manifest.categories.EYE_COLOR} value={selection.eye_color} onPick={(c) => setAttr("eye_color", c)} />}

          {tab === "cabello" &&
            (hairOk ? (
              <div className="space-y-5">
                <SwatchRow items={manifest.categories.HAIR_COLOR} value={selection.hair_color} onPick={(c) => setAttr("hair_color", c)} label="Color" />
                <Field label="Peinado">
                  {skinRules.hair_variant === "HELMET_FIT" && (
                    <p className="mb-2 rounded-xl bg-amarillo p-2 text-xs">
                      Con {skin.displayName.toLowerCase()} el cabello se recorta automáticamente bajo el casco.
                    </p>
                  )}
                  <OptionGrid
                    items={manifest.categories.HAIR_STYLE}
                    value={selection.hair_style}
                    onPick={(c) => setAttr("hair_style", c)}
                    preview={(a) => ({ ...selection, hair_style: a.code, skin_theme: "SKIN_ZOMBIE_FRIENDLY" })}
                    manifest={manifest}
                    crop
                  />
                </Field>
              </div>
            ) : (
              <div className="rounded-2xl bg-lavanda/70 p-4 text-sm">
                <p className="font-bold">El atuendo {skin.displayName} cubre el cabello 🔒</p>
                <p className="mt-1 text-muted">Su casco o capucha es cerrado, así que el cabello no se borda. Elige otro atuendo para personalizar el peinado.</p>
              </div>
            ))}

          {tab === "nombre" && (
            <div className="space-y-5">
              <label className="flex items-center justify-between rounded-2xl bg-rosa/50 p-3">
                <span className="font-bold">
                  Bordar nombre <span className="text-sm font-semibold text-brand">+{formatPrice(manifest.textPrice)}</span>
                </span>
                <input type="checkbox" className="h-6 w-6 accent-brand" checked={text.enabled} onChange={(e) => setText({ enabled: e.target.checked })} />
              </label>
              {text.enabled && (
                <>
                  <Field label="Nombre del bebé">
                    <input
                      value={text.content}
                      maxLength={12}
                      onChange={(e) => setText({ content: e.target.value.replace(/[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ\s]/g, "").slice(0, 12) })}
                      placeholder="Ej. Mateo"
                      className={`w-full rounded-2xl border bg-paper px-4 py-3 text-lg font-bold outline-none focus:ring-2 focus:ring-brand/40 ${textValid ? "border-line" : "border-red-400"}`}
                      autoComplete="off"
                    />
                    <p className="mt-1 text-right text-xs text-muted">{text.content.length}/12 · solo letras</p>
                  </Field>
                  <Field label="Tipografía">
                    <div className="grid grid-cols-2 gap-2">
                      {([["ROUNDED_BLOCK", "Bloque redondeado", "'Arial Rounded MT Bold','Trebuchet MS',sans-serif"], ["SCRIPT", "Cursiva", "'Segoe Script','Brush Script MT',cursive"]] as const).map(([id, label, ff]) => (
                        <button key={id} type="button" onClick={() => setText({ font_style: id })} className={`rounded-2xl border p-3 text-left ${text.font_style === id ? "border-brand bg-rosa/50 ring-2 ring-brand" : "border-line bg-paper"}`}>
                          <span className="block text-xl" style={{ fontFamily: ff, fontWeight: 800 }}>{text.content || "Mateo"}</span>
                          <span className="text-xs text-muted">{label}</span>
                        </button>
                      ))}
                    </div>
                  </Field>
                  <Field label="Ubicación">
                    <div className="grid grid-cols-2 gap-2">
                      {([["STRAIGHT", "Debajo, recto"], ["ARC", "En arco inferior"]] as const).map(([id, label]) => (
                        <button key={id} type="button" onClick={() => setText({ layout: id })} className={`rounded-2xl border py-3 text-sm font-bold ${text.layout === id ? "border-brand bg-rosa ring-2 ring-brand" : "border-line bg-paper"}`}>
                          {label}
                        </button>
                      ))}
                    </div>
                  </Field>
                  <Field label={`Hilo: ${thread(text.thread_id).name} (${thread(text.thread_id).brand} ${thread(text.thread_id).code})`}>
                    <div className="flex flex-wrap gap-3">
                      {sku.textThreads.map((id) => (
                        <Swatch key={id} hex={THREADS[id as keyof typeof THREADS].hex} label={THREADS[id as keyof typeof THREADS].name} active={text.thread_id === id} onClick={() => setText({ thread_id: id })} />
                      ))}
                    </div>
                    <p className="mt-2 text-xs text-muted">Solo mostramos hilos que contrastan con la prenda {sku.colorName.toLowerCase()}.</p>
                  </Field>
                </>
              )}
            </div>
          )}

          {errors.length > 0 && (
            <div className="mt-4 rounded-2xl bg-red-50 p-3 text-sm text-red-700" role="alert">
              {errors.filter(Boolean).map((e, i) => (
                <p key={i}>{e}</p>
              ))}
            </div>
          )}
        </div>

        <div className="fixed inset-x-3 bottom-[calc(4.9rem+env(safe-area-inset-bottom))] z-30 rounded-3xl border-2 border-ink bg-paper/95 px-4 py-3 shadow-[var(--shadow-pop)] backdrop-blur md:static md:inset-auto md:rounded-none md:border-0 md:border-t md:border-line md:shadow-none">
          <div className="mx-auto flex max-w-6xl items-center gap-3">
            <div className="flex-1 leading-tight">
              <p className="font-display text-2xl font-semibold">{formatPrice(price)}</p>
              <p className="text-[11px] text-muted">
                Prenda + avatar {formatPrice(garment.basePrice)}
                {textExtra > 0 && ` · nombre +${formatPrice(textExtra)}`}
              </p>
            </div>
            <button
              type="button"
              onClick={handleAdd}
              disabled={busy || sku.available <= 0}
              className="rounded-full bg-brand px-6 py-3.5 font-bold text-white shadow-[var(--shadow-soft)] transition hover:-translate-y-0.5 hover:bg-brand-dark disabled:opacity-50"
            >
              {busy ? "Validando…" : sku.available <= 0 ? "Agotado" : "Agregar al carrito"}
            </button>
          </div>
          <p className="mt-1 text-center text-[10px] text-muted md:hidden">
            <Link href="/carrito" className="underline">Ver carrito</Link>
          </p>
        </div>
      </section>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted">{label}</p>
      {children}
    </div>
  );
}

function Swatch({ hex, label, active, onClick, big }: { hex: string; label: string; active: boolean; onClick: () => void; big?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      aria-pressed={active}
      className={`${big ? "h-12 w-12" : "h-11 w-11"} rounded-full border border-ink/10 shadow-inner transition hover:scale-105 active:scale-90 ${active ? "ring-[3px] ring-brand ring-offset-2 ring-offset-cream" : ""}`}
      style={{ background: hex }}
    />
  );
}

function SwatchRow({ items, value, onPick, note, label }: { items: ManifestAttribute[]; value: string; onPick: (c: string) => void; note?: string; label?: string }) {
  const current = items.find((i) => i.code === value);
  return (
    <Field label={`${label ? `${label}: ` : ""}${current?.displayName ?? ""}`}>
      <div className="flex flex-wrap gap-3">
        {items.map((i) => (
          <Swatch key={i.code} hex={i.swatchHex ?? "#ccc"} label={i.displayName} active={i.code === value} onClick={() => onPick(i.code)} />
        ))}
      </div>
      {note && <p className="mt-2 text-xs text-muted">{note}</p>}
    </Field>
  );
}

function OptionGrid({
  items,
  value,
  onPick,
  preview,
  manifest,
  grouped,
  crop,
}: {
  items: ManifestAttribute[];
  value: string;
  onPick: (code: string) => void;
  preview: (a: ManifestAttribute) => AvatarSelection;
  manifest: Manifest;
  grouped?: boolean;
  crop?: boolean;
}) {
  const groups = grouped ? [...new Set(items.map((i) => i.group ?? ""))] : [""];
  return (
    <div className="space-y-4">
      {groups.map((g) => (
        <div key={g}>
          {g && <p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted">{g}</p>}
          <div className="grid grid-cols-3 gap-2">
            {items
              .filter((i) => !grouped || (i.group ?? "") === g)
              .map((i) => {
                const svg = composeAvatarSvg(resolveLayers(manifest, preview(i)), null, {
                  uid: `opt-${i.code}`,
                  attrs: crop ? 'preserveAspectRatio="xMidYMid slice"' : "",
                });
                return (
                  <button
                    key={i.code}
                    type="button"
                    onClick={() => onPick(i.code)}
                    aria-pressed={i.code === value}
                    className={`rounded-3xl border-2 bg-paper p-1.5 text-center transition hover:-translate-y-0.5 active:scale-95 ${i.code === value ? "border-brand bg-rosa/60" : "border-transparent shadow-sm"}`}
                  >
                    <div className={`aspect-square overflow-hidden rounded-[1.1rem] bg-celeste/50 ${crop ? "[&_svg]:scale-[1.6] [&_svg]:origin-[50%_30%]" : ""}`}>
                      <Svg markup={svg} className="h-full w-full" />
                    </div>
                    <span className="mt-1 block text-[11px] font-bold leading-tight">{i.displayName}</span>
                  </button>
                );
              })}
          </div>
        </div>
      ))}
    </div>
  );
}
