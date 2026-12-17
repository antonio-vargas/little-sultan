import { randomBytes } from "node:crypto";
import { z } from "zod";
import { prisma } from "@/server/db";
import { ApiError, handle, json } from "@/server/http";
import { signPayload } from "@/server/orders";

/**
 * Pasarela de pago SIMULADA (solo desarrollo). Emite el webhook firmado tal como lo haría
 * la pasarela real y, opcionalmente, lo reenvía para demostrar la idempotencia ante reintentos.
 */
const schema = z.object({ session_id: z.string(), outcome: z.enum(["approve", "decline"]), retries: z.number().int().min(0).max(3).default(1) });

export const POST = handle(async (req: Request) => {
  if (process.env.NODE_ENV === "production" && process.env.ENABLE_PAYMENT_SIMULATOR !== "true") {
    throw new ApiError(404, "No disponible");
  }
  const { session_id, outcome, retries } = schema.parse(await req.json());
  const order = await prisma.order.findUnique({ where: { paymentSessionId: session_id } });
  if (!order) throw new ApiError(404, "Sesión desconocida");

  const event = {
    id: `evt_${randomBytes(10).toString("hex")}`,
    type: outcome === "approve" ? "payment.succeeded" : "payment.failed",
    data: { session_id, amount: Number(order.totalAmount) },
  };
  const raw = JSON.stringify(event);
  const target = new URL("/api/v1/payments/webhook", process.env.APP_URL ?? new URL(req.url).origin);
  const deliveries = [];
  for (let i = 0; i <= retries; i++) {
    const r = await fetch(target, { method: "POST", headers: { "content-type": "application/json", "x-signature": signPayload(raw) }, body: raw });
    deliveries.push({ attempt: i + 1, http: r.status, body: await r.json() });
  }
  return json({ event_id: event.id, order_id: order.id, deliveries });
});
