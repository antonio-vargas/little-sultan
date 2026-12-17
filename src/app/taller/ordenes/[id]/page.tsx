import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/server/db";
import { QA_CHECKLIST, type ManufacturingSpec } from "@/server/spec";
import { PRODUCTION_LABELS, formatPrice } from "@/lib/format";
import { composeAvatarSvg, type AvatarRecipe } from "@/lib/avatar/engine";
import { aiOverlaySvg, garmentLayerSvg, mockupSvg } from "@/lib/mockup";
import { GARMENT_MODELS, PLACEMENT_LABELS, TECHNIQUE_LABELS, type EmbroideryZone, type GarmentShape, type Size, type ZoneSize } from "@/lib/garments";
import { TRAIT_LABELS, type TraitKey } from "@/lib/ai/traits";
import type { AiManufacturingSpec } from "@/server/aiOrder";
import { Svg } from "@/components/Svg";
import { WorkshopActions } from "@/components/WorkshopActions";
import { StatusTimeline } from "@/components/StatusTimeline";
import { PrintButton } from "@/components/PrintButton";

export const dynamic = "force-dynamic";

const LAYER_LABEL: Record<string, string> = {
  layer_hair_back: "Cabello posterior",
  layer_skin_body: "Traje",
  layer_hands: "Manos",
  layer_head_base: "Cabeza",
  layer_eyes: "Ojos",
  layer_hair_front: "Cabello frontal",
  layer_skin_headgear: "Accesorio cefálico",
  layer_embroidery_text: "Nombre",
};

/** Hoja de Ruta / Ficha técnica imprimible para el operario (SDD §8.2). */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const order = await prisma.order.findUnique({
    where: { id },
    include: {
      items: { include: { garmentSku: { include: { model: true } } } },
      statusHistory: { orderBy: { createdAt: "asc" } },
    },
  });
  if (!order || order.paymentStatus !== "PAGADO") notFound();
  const ship = order.shippingAddress as Record<string, string>;

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link href="/taller" className="text-sm font-bold text-muted underline">← Tablero</Link>
        <div className="flex gap-2">
          <a href={`/api/v1/workshop/orders/${order.id}/spec`} className="rounded-full border border-line bg-white px-4 py-2 text-sm font-bold" target="_blank">
            JSON
          </a>
          <PrintButton />
        </div>
      </div>

      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-muted">Orden de producción · Hoja de ruta</p>
          <h1 className="font-display text-3xl font-bold">
            #{order.orderNumber} {order.isGift && <span className="text-xl">🎁 Regalo</span>}
          </h1>
          <p className="text-sm text-muted">Pagado {order.paidAt?.toLocaleString("es-PE")} · {PRODUCTION_LABELS[order.productionStatus]}</p>
        </div>
        <div className="w-full max-w-md">
          <StatusTimeline status={order.productionStatus} />
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <div className="space-y-6">
          {order.items.map((item, idx) => {
            const anySpec = item.manufacturingSpec as unknown as ManufacturingSpec | AiManufacturingSpec;
            if ("kind" in anySpec && anySpec.kind === "AI_DESIGN") {
              const shape = GARMENT_MODELS.find((g) => g.slug === item.garmentSku.model.slug)!.shape;
              const zone = (item.garmentSku.model.embroideryZoneMm as unknown as EmbroideryZone).sizes[item.garmentSku.size];
              return <AiItem key={item.id} idx={idx} spec={anySpec} shape={shape} zone={zone} colorHex={item.garmentSku.colorHex} frozenAt={item.recipeFrozenAt} />;
            }
            const spec = anySpec as ManufacturingSpec;
            const recipe = item.avatarRecipe as unknown as AvatarRecipe;
            const shape = GARMENT_MODELS.find((g) => g.slug === item.garmentSku.model.slug)!.shape;
            const zone = (item.garmentSku.model.embroideryZoneMm as unknown as EmbroideryZone).sizes[item.garmentSku.size as Size];
            const avatar = composeAvatarSvg(recipe.avatar.resolved_layers, recipe.custom_text, { uid: `w${idx}`, attrs: `x="100" y="60" width="1000" height="1000"` });
            const mock = mockupSvg({ shape, colorHex: item.garmentSku.colorHex, zone, layers: recipe.avatar.resolved_layers, text: recipe.custom_text, uid: `wm${idx}`, showZone: true });
            const side = spec.placement.design_size_mm.width;
            return (
              <article key={item.id} className="break-inside-avoid space-y-4 rounded-3xl border border-line bg-white p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold uppercase text-muted">Ítem {idx + 1} · Retirar de almacén</p>
                    <p className="text-lg font-bold">{spec.garment.pick_label}</p>
                    <p className="font-mono text-sm">{spec.garment.sku_code} · Cantidad: {item.quantity}</p>
                    <p className="text-xs text-muted">{spec.garment.fabric}</p>
                  </div>
                  <span className="rounded-full bg-cream px-3 py-1 text-xs font-bold">
                    Receta congelada {item.recipeFrozenAt?.toLocaleDateString("es-PE")}
                  </span>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <figure>
                    <div className="aspect-square rounded-2xl bg-cream">
                      <Svg markup={mock} className="h-full w-full" />
                    </div>
                    <figcaption className="mt-1 text-xs text-muted">
                      {PLACEMENT_LABELS[spec.placement.position as keyof typeof PLACEMENT_LABELS] ?? spec.placement.position} · centro a {spec.placement.anchor_from_neckline_center_mm.x} mm
                      del eje y {spec.placement.anchor_from_neckline_center_mm.y} mm bajo el escote
                    </figcaption>
                  </figure>
                  <figure>
                    <Svg
                      className="w-full rounded-2xl bg-cream"
                      markup={`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 1200">${avatar}
<rect x="100" y="60" width="1000" height="1000" fill="none" stroke="#c2410c" stroke-dasharray="12 10" stroke-width="3"/>
<g stroke="#2b2620" stroke-width="4"><line x1="100" y1="1110" x2="1100" y2="1110"/><line x1="100" y1="1090" x2="100" y2="1130"/><line x1="1100" y1="1090" x2="1100" y2="1130"/>
<line x1="1150" y1="60" x2="1150" y2="1060"/><line x1="1130" y1="60" x2="1170" y2="60"/><line x1="1130" y1="1060" x2="1170" y2="1060"/></g>
<text x="600" y="1170" text-anchor="middle" font-size="44" font-weight="700" fill="#2b2620" font-family="sans-serif">${side} mm</text>
<text x="1185" y="560" text-anchor="middle" font-size="44" font-weight="700" fill="#2b2620" font-family="sans-serif" transform="rotate(90 1185 560)">${side} mm</text></svg>`}
                    />
                    <figcaption className="mt-1 text-xs text-muted">
                      Diseño {side}×{side} mm (zona máx. {spec.placement.zone_mm.width}×{spec.placement.zone_mm.height} mm)
                      {spec.custom_text && ` · avatar ${spec.placement.avatar_size_mm} mm + nombre`}
                    </figcaption>
                  </figure>
                </div>

                <div className="grid gap-3 text-sm sm:grid-cols-5">
                  {Object.entries(spec.avatar).map(([k, v]) => (
                    <div key={k} className="rounded-xl bg-cream p-2">
                      <p className="text-[10px] font-bold uppercase text-muted">{k.replace("_", " ")}</p>
                      <p className="font-bold leading-tight">{v.name}</p>
                    </div>
                  ))}
                </div>

                <div>
                  <h3 className="mb-2 font-bold">Secuencia de agujas / hilos</h3>
                  <table className="w-full text-left text-sm">
                    <thead className="text-xs uppercase text-muted">
                      <tr><th className="py-1">Aguja</th><th>Hilo</th><th>Código</th><th className="hidden sm:table-cell">Capas</th></tr>
                    </thead>
                    <tbody>
                      {spec.needles.map((n) => (
                        <tr key={n.needle} className="border-t border-line">
                          <td className="py-1.5 font-bold">{n.needle}</td>
                          <td>
                            <span className="mr-2 inline-block h-4 w-4 rounded-full border border-black/10 align-[-3px]" style={{ background: n.hex }} />
                            {n.name}
                          </td>
                          <td className="font-mono">{n.brand} {n.code}</td>
                          <td className="hidden text-xs text-muted sm:table-cell">{[...new Set(n.used_in)].map((l) => LAYER_LABEL[l] ?? l).join(", ")}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {spec.custom_text && (
                  <p className="rounded-xl bg-cream p-3 text-sm">
                    <b>Nombre:</b> “{spec.custom_text.content}” · {spec.custom_text.font_style === "SCRIPT" ? "Cursiva" : "Bloque redondeado"} ·{" "}
                    {spec.custom_text.layout === "ARC" ? "en arco inferior" : "recto debajo"} · <span className="font-mono">{spec.custom_text.thread_code}</span>
                  </p>
                )}

                <div>
                  <h3 className="mb-2 font-bold">Matrices de ponchado (.DST)</h3>
                  <div className="flex flex-wrap gap-2 text-xs">
                    {[...spec.embroidery_files.base_matrix.map((f) => ({ ...f, base: true })), ...spec.embroidery_files.sub_matrices.map((f) => ({ ...f, base: false }))].map(
                      (f) =>
                        f.url && (
                          <a key={f.url} href={f.url} className={`rounded-full border px-3 py-1.5 font-semibold ${f.base ? "border-brand text-brand" : "border-line"}`}>
                            ⬇ {LAYER_LABEL[f.layer] ?? f.layer} <span className="font-mono opacity-60">{f.url.split("/").pop()}</span>
                          </a>
                        ),
                    )}
                  </div>
                  <p className="mt-2 text-xs text-muted">{spec.embroidery_files.merge_note}</p>
                </div>
              </article>
            );
          })}
        </div>

        <aside className="space-y-4">
          <div className="no-print">
            <WorkshopActions orderId={order.id} status={order.productionStatus} qa={QA_CHECKLIST.map((q) => ({ id: q.id, label: q.label }))} />
          </div>
          {order.isGift && (
            <div className="rounded-3xl border-2 border-dashed border-brand/40 bg-white p-4 text-sm">
              <p className="font-bold">Tarjeta de regalo</p>
              <p className="mt-2 font-display text-lg italic">“{order.giftMessage}”</p>
              {order.hidePrices && <p className="mt-2 text-xs font-bold text-brand">⚠ Guía de remisión SIN precios</p>}
            </div>
          )}
          <div className="rounded-3xl border border-line bg-white p-4 text-sm">
            <p className="font-bold">Envío</p>
            <p>{ship.recipient_name}</p>
            <p className="text-muted">{ship.address}, {ship.district}, {ship.city}</p>
            {ship.reference && <p className="text-muted">Ref: {ship.reference}</p>}
            <p className="text-muted">Tel. {ship.phone}</p>
            {!order.hidePrices && <p className="mt-2 font-bold">Total {formatPrice(Number(order.totalAmount))}</p>}
          </div>
          <div className="rounded-3xl border border-line bg-white p-4 text-sm">
            <p className="mb-2 font-bold">Historial</p>
            <ul className="space-y-1.5">
              {order.statusHistory.map((h) => (
                <li key={h.id}>
                  <span className="font-semibold">{PRODUCTION_LABELS[h.toStatus]}</span>
                  <span className="text-muted"> · {h.createdAt.toLocaleString("es-PE", { dateStyle: "short", timeStyle: "short" })} · {h.actor}</span>
                  {h.note && <p className="text-xs text-muted">{h.note}</p>}
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}

/** Ítem con diseño generado por IA: la imagen es la referencia para ponchado o separación de colores. */
function AiItem({ idx, spec, shape, zone, colorHex, frozenAt }: { idx: number; spec: AiManufacturingSpec; shape: GarmentShape; zone: ZoneSize; colorHex: string; frozenAt: Date | null }) {
  const img = spec.design.image_url ?? "";
  const side = spec.placement.design_size_mm.width;
  const garment = garmentLayerSvg(shape, colorHex, `wg${idx}`);
  const overlay = aiOverlaySvg({ shape, zone, imageUrl: img, technique: spec.technique, uid: `wa${idx}`, showZone: true });
  return (
    <article className="break-inside-avoid space-y-4 rounded-3xl border border-line bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-xs font-bold uppercase text-muted">Ítem {idx + 1} · Retirar de almacén</p>
          <p className="text-lg font-bold">{spec.garment.pick_label}</p>
          <p className="font-mono text-sm">{spec.garment.sku_code} · Cantidad: {spec.quantity}</p>
          <p className="text-xs text-muted">{spec.garment.fabric}</p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <span className="rounded-full bg-ink px-3 py-1 text-xs font-bold text-cream">Diseño IA · {TECHNIQUE_LABELS[spec.technique]}</span>
          <span className="rounded-full bg-cream px-3 py-1 text-xs font-bold">Receta congelada {frozenAt?.toLocaleDateString("es-PE")}</span>
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <figure>
          <div className="relative aspect-square rounded-2xl bg-cream">
            <Svg markup={garment} className="absolute inset-0" />
            <Svg markup={overlay} className="absolute inset-0" />
          </div>
          <figcaption className="mt-1 text-xs text-muted">
            {spec.placement.label} · centro a {spec.placement.anchor_mm.x} mm del eje y {spec.placement.anchor_mm.y} mm bajo la referencia
          </figcaption>
        </figure>
        <figure>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={img} alt="Diseño original generado" className="aspect-square w-full rounded-2xl border border-line bg-white object-contain" />
          <figcaption className="mt-1 flex items-center justify-between gap-2 text-xs text-muted">
            <span>Tamaño final {side}×{side} mm · máx. {spec.design.max_colors} {spec.technique === "BORDADO" ? "hilos" : "tintas"}</span>
            <a href={img} download className="no-print rounded-full border border-line px-3 py-1 font-bold text-ink">⬇ Imagen original</a>
          </figcaption>
        </figure>
      </div>
      {spec.design.traits && (
        <div className="grid gap-2 text-sm sm:grid-cols-3">
          {(Object.entries(spec.design.traits) as [TraitKey, string][]).map(([k, v]) => (
            <div key={k} className="rounded-xl bg-cream p-2">
              <p className="text-[10px] font-bold uppercase text-muted">{TRAIT_LABELS[k]}</p>
              <p className="font-bold capitalize leading-tight">{v}</p>
            </div>
          ))}
        </div>
      )}
      <div>
        <h3 className="mb-2 font-bold">Pasos de producción · {TECHNIQUE_LABELS[spec.technique]}</h3>
        <ol className="list-decimal space-y-1 pl-5 text-sm">
          {spec.production_steps.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
      </div>
    </article>
  );
}
