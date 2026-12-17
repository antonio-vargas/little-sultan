import Link from "next/link";
import { prisma } from "@/server/db";
import { PRODUCTION_LABELS } from "@/lib/format";

export const dynamic = "force-dynamic";

const COLUMNS = ["PENDIENTE_MATRIZ", "EN_BORDADO", "CONTROL_CALIDAD", "EMPACADO", "ENVIADO"] as const;

export default async function Workshop() {
  const orders = await prisma.order.findMany({
    where: { paymentStatus: "PAGADO" },
    orderBy: { paidAt: "asc" },
    include: { items: { include: { garmentSku: true } } },
  });
  const pending = await prisma.order.count({ where: { paymentStatus: "PENDIENTE" } });

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-muted">Back-office</p>
          <h1 className="font-display text-3xl font-bold">Taller de bordado</h1>
        </div>
        <p className="text-sm text-muted">{orders.length} órdenes de producción · {pending} esperando pago</p>
      </div>
      <div className="no-scrollbar mt-6 grid auto-cols-[minmax(240px,1fr)] grid-flow-col gap-3 overflow-x-auto pb-4">
        {COLUMNS.map((col) => {
          const list = orders.filter((o) => o.productionStatus === col);
          return (
            <section key={col} className="rounded-3xl bg-line/40 p-3">
              <h2 className="mb-3 flex justify-between px-1 text-sm font-bold">
                {PRODUCTION_LABELS[col]} <span className="text-muted">{list.length}</span>
              </h2>
              <div className="space-y-2">
                {list.map((o) => (
                  <Link key={o.id} href={`/taller/ordenes/${o.id}`} className="flex gap-3 rounded-2xl bg-white p-3 shadow-sm hover:shadow-md">
                    {o.items[0]?.renderedPreviewUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={o.items[0].renderedPreviewUrl} alt="" className="h-14 w-14 rounded-xl bg-cream p-0.5" />
                    )}
                    <div className="min-w-0 text-sm">
                      <p className="font-bold">#{o.orderNumber} {o.isGift && "🎁"}</p>
                      {o.items.map((i) => (
                        <p key={i.id} className="truncate font-mono text-[11px] text-muted">{i.garmentSku.skuCode} ×{i.quantity}</p>
                      ))}
                      <p className="text-[11px] text-muted">{o.paidAt?.toLocaleString("es-PE", { dateStyle: "short", timeStyle: "short" })}</p>
                    </div>
                  </Link>
                ))}
                {list.length === 0 && <p className="px-1 py-4 text-center text-xs text-muted">Sin órdenes</p>}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
