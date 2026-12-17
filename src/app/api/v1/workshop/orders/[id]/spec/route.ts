import { prisma } from "@/server/db";
import { ApiError, handle, json } from "@/server/http";

export const dynamic = "force-dynamic";

/** Ficha Técnica de Producción (JSON). La versión imprimible está en /taller/ordenes/{id}/ficha. */
export const GET = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const itemId = new URL(req.url).searchParams.get("item");
  const order = await prisma.order.findUnique({ where: { id }, include: { items: true } });
  if (!order) throw new ApiError(404, "Orden no encontrada");
  if (order.paymentStatus !== "PAGADO") throw new ApiError(409, "La ficha se genera al aprobarse el pago");
  const items = order.items.filter((i) => !itemId || i.id === itemId);
  if (!items.length) throw new ApiError(404, "Ítem no encontrado");
  const specs = items.map((i) => i.manufacturingSpec);
  return json(itemId ? specs[0] : { order_number: order.orderNumber, production_status: order.productionStatus, specs }, {
    headers: { "content-disposition": `inline; filename="ficha-${order.orderNumber}.json"` },
  });
});
