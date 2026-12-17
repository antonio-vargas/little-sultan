import { prisma } from "@/server/db";
import { handle, json } from "@/server/http";
import type { ProductionStatus } from "@prisma/client";

export const dynamic = "force-dynamic";

export const GET = handle(async (req: Request) => {
  const status = new URL(req.url).searchParams.get("status") as ProductionStatus | null;
  const orders = await prisma.order.findMany({
    where: { paymentStatus: "PAGADO", ...(status ? { productionStatus: status } : {}) },
    orderBy: { paidAt: "asc" },
    include: { items: { include: { garmentSku: true } } },
  });
  return json({
    orders: orders.map((o) => ({
      id: o.id,
      order_number: o.orderNumber,
      production_status: o.productionStatus,
      paid_at: o.paidAt,
      is_gift: o.isGift,
      items: o.items.map((i) => ({ sku_code: i.garmentSku.skuCode, quantity: i.quantity, spec_url: i.manufacturingSpecUrl })),
    })),
  });
});
