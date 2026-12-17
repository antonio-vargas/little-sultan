import { prisma } from "@/server/db";
import { ApiError, handle, json } from "@/server/http";

export const dynamic = "force-dynamic";

/** Seguimiento público del pedido (el UUID actúa como token no adivinable). */
export const GET = handle(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new ApiError(404, "Pedido no encontrado");
  const o = await prisma.order.findUnique({
    where: { id },
    include: {
      items: { include: { garmentSku: { include: { model: true } } } },
      statusHistory: { orderBy: { createdAt: "asc" } },
      notifications: { orderBy: { createdAt: "asc" } },
    },
  });
  if (!o) throw new ApiError(404, "Pedido no encontrado");
  return json({
    id: o.id,
    order_number: o.orderNumber,
    payment_status: o.paymentStatus,
    production_status: o.productionStatus,
    total_amount: Number(o.totalAmount),
    is_gift: o.isGift,
    items: o.items.map((i) => ({
      garment: `${i.garmentSku.model.name} · ${i.garmentSku.colorName} · ${i.garmentSku.size}`,
      quantity: i.quantity,
      preview_url: i.renderedPreviewUrl,
    })),
    history: o.statusHistory.map((h) => ({ status: h.toStatus, at: h.createdAt })),
    notifications: o.notifications.map((n) => ({ subject: n.subject, at: n.createdAt })),
  });
});
