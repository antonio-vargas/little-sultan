import { notFound } from "next/navigation";
import { prisma } from "@/server/db";
import { formatPrice, PAYMENT_LABELS, PRODUCTION_LABELS } from "@/lib/format";
import { StatusTimeline } from "@/components/StatusTimeline";

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const order = await prisma.order.findUnique({
    where: { id },
    include: {
      items: { include: { garmentSku: { include: { model: true } } } },
      notifications: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!order) notFound();
  const ship = order.shippingAddress as Record<string, string>;

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-8">
      <div>
        <p className="text-sm text-muted">Pedido #{order.orderNumber}</p>
        <h1 className="font-display text-3xl font-semibold">
          {order.paymentStatus === "PAGADO" ? `¡Gracias, ${order.customerName.split(" ")[0]}!` : `Pago ${PAYMENT_LABELS[order.paymentStatus].toLowerCase()}`}
        </h1>
        <p className="text-muted">
          {order.paymentStatus === "PAGADO"
            ? `Estado: ${PRODUCTION_LABELS[order.productionStatus]}. Te avisaremos a ${order.customerEmail} en cada etapa.`
            : order.paymentStatus === "PENDIENTE"
              ? "Aún no recibimos tu pago."
              : "El pedido no se procesó y el stock fue liberado."}
        </p>
      </div>

      {order.paymentStatus === "PAGADO" && (
        <div className="rounded-[var(--radius-blob)] bg-paper shadow-[var(--shadow-soft)] p-4">
          <StatusTimeline status={order.productionStatus} />
        </div>
      )}

      <div className="space-y-3">
        {order.items.map((i) => (
          <div key={i.id} className="flex items-center gap-4 rounded-[var(--radius-blob)] bg-paper shadow-[var(--shadow-soft)] p-3">
            {i.renderedPreviewUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={i.renderedPreviewUrl} alt="Avatar bordado" className="h-24 w-24 rounded-2xl bg-cream p-1" />
            )}
            <div className="flex-1">
              <p className="font-bold">{i.garmentSku.model.name}</p>
              <p className="text-sm text-muted">{i.garmentSku.colorName} · Talla {i.garmentSku.size} · ×{i.quantity}</p>
            </div>
            {!order.hidePrices && <p className="font-bold">{formatPrice(Number(i.unitPrice) * i.quantity)}</p>}
          </div>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-[var(--radius-blob)] bg-paper shadow-[var(--shadow-soft)] p-4 text-sm">
          <p className="mb-1 font-bold">Envío a</p>
          <p>{ship.recipient_name}</p>
          <p className="text-muted">{ship.address}, {ship.district}, {ship.city}</p>
          {!order.hidePrices && <p className="mt-2 font-bold">Total {formatPrice(Number(order.totalAmount))}</p>}
          {order.isGift && <p className="mt-2 rounded-xl bg-cream p-2 italic">🎁 “{order.giftMessage}”</p>}
        </div>
        <div className="rounded-[var(--radius-blob)] bg-paper shadow-[var(--shadow-soft)] p-4 text-sm">
          <p className="mb-1 font-bold">Notificaciones enviadas</p>
          {order.notifications.length === 0 && <p className="text-muted">Ninguna todavía.</p>}
          <ul className="space-y-1">
            {order.notifications.map((n) => (
              <li key={n.id}>
                <span className="text-muted">{n.createdAt.toLocaleString("es-PE", { dateStyle: "short", timeStyle: "short" })}</span> · {n.subject}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
