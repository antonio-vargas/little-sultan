import { notFound } from "next/navigation";
import { prisma } from "@/server/db";
import { formatPrice, PAYMENT_LABELS } from "@/lib/format";
import { PaymentSimulator } from "@/components/PaymentSimulator";

export const dynamic = "force-dynamic";

/** Página de la pasarela de pago SIMULADA (en producción se redirige a la pasarela real). */
export default async function Page({ params }: { params: Promise<{ session: string }> }) {
  const { session } = await params;
  const order = await prisma.order.findUnique({ where: { paymentSessionId: session }, include: { items: true } });
  if (!order) notFound();
  return (
    <div className="mx-auto max-w-md px-4 py-10">
      <div className="rounded-[var(--radius-blob)] bg-paper shadow-[var(--shadow-soft)] p-6 shadow-sm">
        <p className="text-xs font-bold uppercase tracking-wider text-muted">Pasarela de pago · modo prueba</p>
        <h1 className="mt-1 font-display text-2xl font-semibold">Pedido #{order.orderNumber}</h1>
        <p className="mt-4 text-4xl font-extrabold">{formatPrice(Number(order.totalAmount))}</p>
        <p className="text-sm text-muted">
          {order.items.reduce((n, i) => n + i.quantity, 0)} prenda(s) · estado del pago: <b>{PAYMENT_LABELS[order.paymentStatus]}</b>
        </p>
        <p className="mt-1 text-xs text-muted">Reserva válida hasta {order.reservationExpiresAt.toLocaleTimeString("es-PE")}</p>
        <PaymentSimulator sessionId={session} orderId={order.id} disabled={order.paymentStatus !== "PENDIENTE"} />
      </div>
    </div>
  );
}
