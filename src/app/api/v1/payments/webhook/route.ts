import { handle, json } from "@/server/http";
import { handlePaymentWebhook } from "@/server/orders";

/** Webhook de la pasarela de pago. Firmado con HMAC-SHA256 (cabecera x-signature) e idempotente. */
export const POST = handle(async (req: Request) => {
  const raw = await req.text();
  return json(await handlePaymentWebhook(raw, req.headers.get("x-signature")));
});
