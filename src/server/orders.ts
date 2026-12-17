import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { Prisma, type ProductionStatus } from "@prisma/client";
import { prisma } from "./db";
import { ApiError, money } from "./http";
import { validateRecipe } from "./recipe";
import { getManifest, SHIPPING_FLAT } from "./manifest";
import { putRender } from "./storage";
import { buildManufacturingSpec, QA_CHECKLIST } from "./spec";
import { composeAvatarSvg, type AvatarRecipe } from "@/lib/avatar/engine";
import type { EmbroideryZone, Size } from "@/lib/garments";
import { isAiRecipe } from "@/lib/ai/recipe";
import { buildAiSpec, validateAiItem } from "./aiOrder";

const RESERVATION_MINUTES = 30;

type Tx = Prisma.TransactionClient;

// ---------------------------------------------------------------- notificaciones (RF-12)
const STATUS_MESSAGES: Record<ProductionStatus, { subject: string; body: string } | null> = {
  ESPERANDO_PAGO: null,
  PENDIENTE_MATRIZ: { subject: "¡Pago confirmado! Tu pedido entró a producción", body: "Estamos preparando la matriz de bordado de tu avatar." },
  EN_BORDADO: { subject: "Tu avatar se está bordando", body: "La máquina bordadora ya está dando vida a tu diseño." },
  CONTROL_CALIDAD: { subject: "Tu pedido está en control de calidad", body: "Revisamos puntada por puntada y la suavidad del reverso." },
  EMPACADO: { subject: "Tu pedido está empacado", body: "Tu prenda bordada está lista y empacada con cariño." },
  ENVIADO: { subject: "¡Tu pedido va en camino!", body: "Entregamos tu paquete al courier." },
  CANCELADO: { subject: "Tu pedido fue cancelado", body: "Si tienes dudas, contáctanos." },
};

async function notify(tx: Tx, order: { id: string; orderNumber: number; customerEmail: string }, status: ProductionStatus) {
  const msg = STATUS_MESSAGES[status];
  if (!msg) return;
  await tx.notification.create({
    data: {
      orderId: order.id,
      recipient: order.customerEmail,
      subject: `[Pedido #${order.orderNumber}] ${msg.subject}`,
      body: msg.body,
    },
  });
  // En producción: encolar envío real (SES/SendGrid). En desarrollo se registra en consola.
  console.info(`[notificación] → ${order.customerEmail}: ${msg.subject}`);
}

// ---------------------------------------------------------------- reservas
/** Libera reservas de órdenes impagas vencidas (se invoca de forma perezosa). */
export async function releaseExpiredReservations() {
  const expired = await prisma.order.findMany({
    where: { paymentStatus: "PENDIENTE", reservationExpiresAt: { lt: new Date() } },
    include: { items: true },
  });
  for (const o of expired) {
    await prisma.$transaction(async (tx) => {
      const r = await tx.order.updateMany({ where: { id: o.id, paymentStatus: "PENDIENTE" }, data: { paymentStatus: "EXPIRADO" } });
      if (r.count === 0) return;
      for (const it of o.items) {
        await tx.$executeRaw`UPDATE garment_skus SET reserved_qty = GREATEST(reserved_qty - ${it.quantity}, 0) WHERE id = ${it.garmentSkuId}::uuid`;
      }
    });
  }
}

// ---------------------------------------------------------------- checkout
export const checkoutSchema = z.object({
  customer: z.object({
    email: z.string().email("Email inválido"),
    name: z.string().min(2).max(80),
    phone: z.string().min(6).max(20),
  }),
  shipping: z.object({
    recipient_name: z.string().min(2).max(80),
    address: z.string().min(5).max(160),
    district: z.string().min(2).max(60),
    city: z.string().min(2).max(60),
    reference: z.string().max(160).optional().default(""),
  }),
  gift: z
    .object({
      is_gift: z.boolean(),
      message: z.string().max(300).optional().default(""),
      hide_prices: z.boolean().optional().default(false),
    })
    .default({ is_gift: false, message: "", hide_prices: false }),
  items: z
    .array(z.object({ recipe: z.unknown(), quantity: z.number().int().min(1).max(5) }))
    .min(1, "El carrito está vacío")
    .max(20),
});

export async function createOrder(input: unknown) {
  const data = checkoutSchema.parse(input);
  await releaseExpiredReservations();
  const manifest = await getManifest();

  type Avatar = Awaited<ReturnType<typeof validateRecipe>> & { kind: "AVATAR" };
  type Ai = Awaited<ReturnType<typeof validateAiItem>>;
  const validated: ((Avatar | Ai) & { quantity: number })[] = [];
  for (const [idx, it] of data.items.entries()) {
    try {
      const v = isAiRecipe(it.recipe)
        ? await validateAiItem(it.recipe)
        : { ...(await validateRecipe(it.recipe, { manifest })), kind: "AVATAR" as const };
      validated.push({ ...v, quantity: it.quantity });
    } catch (e) {
      if (e instanceof ApiError) throw new ApiError(e.status, `Ítem ${idx + 1}: ${e.message}`, e.details);
      throw e;
    }
  }

  // Render server-side de cada diseño (vector maestro 1000×1000)
  // (los diseños IA ya tienen imagen almacenada: se usa su URL)
  const renders = await Promise.all(
    validated.map((v) =>
      v.kind === "AI" ? { url: v.previewUrl } : putRender(composeAvatarSvg(v.recipe.avatar.resolved_layers, v.recipe.custom_text, { uid: "r" })),
    ),
  );

  const subtotal = money(validated.reduce((s, v) => s + v.price.unit_price * v.quantity, 0));
  const shipping = SHIPPING_FLAT;
  const total = money(subtotal + shipping);
  const sessionId = `ps_${randomBytes(12).toString("hex")}`;

  const qtyBySku = new Map<string, { qty: number; code: string }>();
  for (const v of validated) {
    const cur = qtyBySku.get(v.sku.id);
    qtyBySku.set(v.sku.id, { qty: (cur?.qty ?? 0) + v.quantity, code: v.sku.skuCode });
  }

  const order = await prisma.$transaction(async (tx) => {
    // Reserva temporal de stock con actualización condicional atómica (sin sobreventa)
    for (const [skuId, { qty, code }] of qtyBySku) {
      const n = await tx.$executeRaw`UPDATE garment_skus SET reserved_qty = reserved_qty + ${qty}
        WHERE id = ${skuId}::uuid AND stock_qty - reserved_qty >= ${qty}`;
      if (n === 0) throw new ApiError(409, `Sin stock suficiente para ${code}`);
    }
    return tx.order.create({
      data: {
        customerEmail: data.customer.email.toLowerCase(),
        customerName: data.customer.name,
        shippingAddress: { ...data.shipping, phone: data.customer.phone },
        isGift: data.gift.is_gift,
        giftMessage: data.gift.is_gift ? data.gift.message : null,
        hidePrices: data.gift.is_gift && data.gift.hide_prices,
        subtotalAmount: subtotal,
        shippingAmount: shipping,
        totalAmount: total,
        paymentSessionId: sessionId,
        reservationExpiresAt: new Date(Date.now() + RESERVATION_MINUTES * 60_000),
        items: {
          create: validated.map((v, i) => ({
            garmentSkuId: v.sku.id,
            quantity: v.quantity,
            unitPrice: v.price.unit_price,
            priceBreakdown: v.price as object,
            avatarRecipe: v.recipe as object,
            renderedPreviewUrl: renders[i].url,
          })),
        },
        statusHistory: { create: { toStatus: "ESPERANDO_PAGO", note: "Orden creada, stock reservado" } },
      },
    });
  });

  return {
    order_id: order.id,
    order_number: order.orderNumber,
    total_amount: total,
    currency: order.currency,
    reservation_expires_at: order.reservationExpiresAt,
    payment: { session_id: sessionId, checkout_url: `/pago/${sessionId}` },
  };
}

// ---------------------------------------------------------------- webhook de pago (idempotente)
export function signPayload(raw: string): string {
  return createHmac("sha256", process.env.PAYMENT_WEBHOOK_SECRET ?? "").update(raw).digest("hex");
}

function verifySignature(raw: string, signature: string | null): boolean {
  if (!signature) return false;
  const expected = Buffer.from(signPayload(raw), "hex");
  const got = Buffer.from(signature, "hex");
  return expected.length === got.length && timingSafeEqual(expected, got);
}

const eventSchema = z.object({
  id: z.string().min(4),
  type: z.enum(["payment.succeeded", "payment.failed"]),
  data: z.object({ session_id: z.string(), amount: z.number() }),
});

export async function handlePaymentWebhook(raw: string, signature: string | null) {
  if (!verifySignature(raw, signature)) throw new ApiError(401, "Firma inválida");
  const event = eventSchema.parse(JSON.parse(raw));

  return prisma.$transaction(
    async (tx) => {
      // 1) Deduplicación por event_id: un reintento de red devuelve 200 sin efectos.
      try {
        await tx.paymentEvent.create({
          data: { eventId: event.id, sessionId: event.data.session_id, type: event.type, payload: event as object },
        });
      } catch (e) {
        if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
          return { status: "duplicate", event_id: event.id };
        }
        throw e;
      }

      // 2) Bloqueo de fila de la orden para serializar eventos concurrentes de la misma sesión.
      const rows = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM orders WHERE payment_session_id = ${event.data.session_id} FOR UPDATE`;
      if (!rows.length) throw new ApiError(404, "Sesión de pago desconocida");
      const order = await tx.order.findUniqueOrThrow({
        where: { id: rows[0].id },
        include: { items: { include: { garmentSku: { include: { model: true } } } } },
      });

      // 3) Idempotencia por estado: solo se procesa desde PENDIENTE/EXPIRADO.
      if (order.paymentStatus === "PAGADO" || order.paymentStatus === "RECHAZADO") {
        return { status: "ignored", reason: `orden ya ${order.paymentStatus}` };
      }

      if (event.type === "payment.failed") {
        if (order.paymentStatus === "PENDIENTE") {
          for (const it of order.items) {
            await tx.$executeRaw`UPDATE garment_skus SET reserved_qty = GREATEST(reserved_qty - ${it.quantity}, 0) WHERE id = ${it.garmentSkuId}::uuid`;
          }
        }
        await tx.order.update({ where: { id: order.id }, data: { paymentStatus: "RECHAZADO", productionStatus: "CANCELADO" } });
        await tx.orderStatusEvent.create({ data: { orderId: order.id, fromStatus: order.productionStatus, toStatus: "CANCELADO", note: "Pago rechazado" } });
        return { status: "processed", order_status: "RECHAZADO" };
      }

      if (Math.abs(event.data.amount - Number(order.totalAmount)) > 0.001) {
        throw new ApiError(400, "El monto pagado no coincide con el total de la orden");
      }

      // 4) Descuento definitivo de inventario (RF-03: solo al confirmarse el pago)
      const notes: string[] = [];
      for (const it of order.items) {
        if (order.paymentStatus === "PENDIENTE") {
          await tx.$executeRaw`UPDATE garment_skus SET stock_qty = stock_qty - ${it.quantity},
            reserved_qty = GREATEST(reserved_qty - ${it.quantity}, 0) WHERE id = ${it.garmentSkuId}::uuid`;
        } else {
          const n = await tx.$executeRaw`UPDATE garment_skus SET stock_qty = stock_qty - ${it.quantity}
            WHERE id = ${it.garmentSkuId}::uuid AND stock_qty - reserved_qty >= ${it.quantity}`;
          if (n === 0) notes.push(`Revisar stock de ${it.garmentSku.skuCode} (pago tras vencer la reserva)`);
        }
      }

      // 5) Pipeline de manufactura (SDD §8): congelar receta y generar ficha técnica
      const attrs = await tx.avatarAttribute.findMany({ select: { code: true, displayName: true } });
      const names = Object.fromEntries(attrs.map((a) => [a.code, a.displayName]));
      for (const it of order.items) {
        if (isAiRecipe(it.avatarRecipe)) {
          const zone = (it.garmentSku.model.embroideryZoneMm as unknown as EmbroideryZone).sizes[it.garmentSku.size];
          const spec = buildAiSpec({
            orderNumber: order.orderNumber,
            itemId: it.id,
            quantity: it.quantity,
            recipe: it.avatarRecipe,
            garment: {
              skuCode: it.garmentSku.skuCode,
              modelName: it.garmentSku.model.name,
              colorName: it.garmentSku.colorName,
              colorHex: it.garmentSku.colorHex,
              size: it.garmentSku.size,
              fabricSpec: it.garmentSku.model.fabricSpec,
            },
            zone,
            isGift: order.isGift,
            giftMessage: order.giftMessage,
          });
          await tx.orderItem.update({
            where: { id: it.id },
            data: { manufacturingSpec: spec as object, manufacturingSpecUrl: `/api/v1/workshop/orders/${order.id}/spec?item=${it.id}`, recipeFrozenAt: new Date() },
          });
          continue;
        }
        const recipe = it.avatarRecipe as unknown as AvatarRecipe;
        const keys = recipe.avatar.resolved_layers.filter((l) => l.z < 80).map((l) => l.asset);
        const assets = await tx.avatarLayerAsset.findMany({ where: { assetKey: { in: keys } }, select: { assetKey: true, embroideryFileUrl: true } });
        const zone = (it.garmentSku.model.embroideryZoneMm as unknown as EmbroideryZone).sizes[it.garmentSku.size as Size];
        const spec = buildManufacturingSpec({
          orderNumber: order.orderNumber,
          itemId: it.id,
          quantity: it.quantity,
          recipe,
          garment: {
            skuCode: it.garmentSku.skuCode,
            modelName: it.garmentSku.model.name,
            colorName: it.garmentSku.colorName,
            colorHex: it.garmentSku.colorHex,
            size: it.garmentSku.size,
            fabricSpec: it.garmentSku.model.fabricSpec,
          },
          zone,
          assets,
          attributeNames: names,
          previewUrl: it.renderedPreviewUrl ?? "",
          isGift: order.isGift,
          giftMessage: order.giftMessage,
        });
        await tx.orderItem.update({
          where: { id: it.id },
          data: {
            manufacturingSpec: spec as object,
            manufacturingSpecUrl: `/api/v1/workshop/orders/${order.id}/spec?item=${it.id}`,
            recipeFrozenAt: new Date(),
          },
        });
      }

      await tx.order.update({
        where: { id: order.id },
        data: { paymentStatus: "PAGADO", paidAt: new Date(), productionStatus: "PENDIENTE_MATRIZ" },
      });
      await tx.orderStatusEvent.create({
        data: { orderId: order.id, fromStatus: order.productionStatus, toStatus: "PENDIENTE_MATRIZ", note: ["Pago aprobado", ...notes].join(". ") },
      });
      await notify(tx, order, "PENDIENTE_MATRIZ");
      return { status: "processed", order_status: "PAGADO" };
    },
    { isolationLevel: "ReadCommitted", timeout: 20_000 },
  );
}

// ---------------------------------------------------------------- flujo de taller (RF-12)
export const PRODUCTION_FLOW: ProductionStatus[] = ["PENDIENTE_MATRIZ", "EN_BORDADO", "CONTROL_CALIDAD", "EMPACADO", "ENVIADO"];

export const transitionSchema = z.object({
  to: z.enum(["EN_BORDADO", "CONTROL_CALIDAD", "EMPACADO", "ENVIADO", "CANCELADO"]),
  note: z.string().max(300).optional(),
  qa: z.record(z.string(), z.boolean()).optional(),
});

export async function transitionOrder(orderId: string, input: unknown, actor: string) {
  const data = transitionSchema.parse(input);
  return prisma.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM orders WHERE id = ${orderId}::uuid FOR UPDATE`;
    if (!rows.length) throw new ApiError(404, "Orden no encontrada");
    const order = await tx.order.findUniqueOrThrow({ where: { id: orderId } });
    if (order.paymentStatus !== "PAGADO") throw new ApiError(409, "La orden no está pagada");

    if (data.to === "CANCELADO") {
      if (order.productionStatus !== "PENDIENTE_MATRIZ") throw new ApiError(409, "Solo se puede cancelar antes de bordar");
    } else {
      const idx = PRODUCTION_FLOW.indexOf(order.productionStatus);
      const next = PRODUCTION_FLOW[idx + 1];
      if (next !== data.to) throw new ApiError(409, `Transición inválida: ${order.productionStatus} → ${data.to}`);
      if (data.to === "EMPACADO") {
        const missing = QA_CHECKLIST.filter((q) => !data.qa?.[q.id]);
        if (missing.length) throw new ApiError(422, "Control de calidad incompleto", missing.map((m) => m.label));
      }
    }

    const updated = await tx.order.update({ where: { id: orderId }, data: { productionStatus: data.to } });
    await tx.orderStatusEvent.create({
      data: {
        orderId,
        fromStatus: order.productionStatus,
        toStatus: data.to,
        actor,
        note: data.to === "EMPACADO" ? ["QA aprobado", data.note].filter(Boolean).join(". ") : data.note,
      },
    });
    await notify(tx, order, data.to);
    return updated;
  });
}
