import { createHash } from "node:crypto";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "./db";
import { ApiError } from "./http";
import { putImage } from "./storage";
import { AI_ATTEMPTS_PER_GARMENT, AI_WINDOW_HOURS, buildPrompt, TRAIT_OPTIONS, type Traits } from "@/lib/ai/traits";
import { GARMENT_MODELS, type Technique } from "@/lib/garments";
import type { SessionUser } from "./auth";

/**
 * Diseños con IA (Gemini). Prisma no habla con Gemini: guarda cada diseño (rasgos, prompt, estado,
 * imagen) para la galería y la caché, y los intentos de cada usuario para aplicar el límite de
 * 3 por prenda en una ventana móvil de 24 h. La llamada HTTP se hace aquí, en el servidor.
 */

const traitsSchema = z.object({
  skin_tone: z.enum(TRAIT_OPTIONS.skin_tone),
  eye_color: z.enum(TRAIT_OPTIONS.eye_color),
  hair_style: z.enum(TRAIT_OPTIONS.hair_style),
  hair_color: z.enum(TRAIT_OPTIONS.hair_color),
  build: z.enum(TRAIT_OPTIONS.build),
  skin_theme: z.enum(TRAIT_OPTIONS.skin_theme),
});

export const designRequestSchema = z.object({
  garment_slug: z.string().max(40),
  technique: z.enum(["BORDADO", "SERIGRAFIA"]),
  traits: traitsSchema,
});

const WINDOW_MS = AI_WINDOW_HOURS * 3_600_000;

function model() {
  return process.env.GEMINI_IMAGE_MODEL || "gemini-2.5-flash-image";
}

/** Solo en desarrollo: AI_IMAGE_PROVIDER="mock" genera una imagen local sin costo. */
function isMockProvider() {
  return process.env.AI_IMAGE_PROVIDER === "mock" && process.env.NODE_ENV !== "production";
}

interface GeminiPart {
  text?: string;
  inlineData?: { mimeType: string; data: string };
}

async function callGemini(prompt: string): Promise<{ data: Buffer; mimeType: string }> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new ApiError(503, "La generación con IA no está configurada (falta GEMINI_API_KEY).");
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model()}:generateContent`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: { responseModalities: ["TEXT", "IMAGE"] },
    }),
    signal: AbortSignal.timeout(90_000),
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const msg: string = body?.error?.message ?? `HTTP ${res.status}`;
    if (res.status === 429) throw new ApiError(503, "El servicio de IA está saturado o sin cuota. Intenta más tarde.", msg.slice(0, 300));
    throw new ApiError(502, "La IA rechazó la solicitud.", msg.slice(0, 300));
  }
  const parts: GeminiPart[] = body?.candidates?.[0]?.content?.parts ?? [];
  const img = parts.find((p) => p.inlineData?.data);
  if (!img?.inlineData) {
    const reason = body?.candidates?.[0]?.finishReason ?? body?.promptFeedback?.blockReason ?? "sin imagen";
    throw new ApiError(502, `La IA no devolvió una imagen (${reason}).`);
  }
  return { data: Buffer.from(img.inlineData.data, "base64"), mimeType: img.inlineData.mimeType };
}

function mockImage(traits: Traits): { data: Buffer; mimeType: string } {
  const esc = (s: string) => s.replace(/[<>&"']/g, "");
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><rect width="1024" height="1024" fill="#fff"/>` +
    `<circle cx="512" cy="380" r="200" fill="#f2c6a0" stroke="#4a2c20" stroke-width="14"/>` +
    `<circle cx="440" cy="370" r="26" fill="#4a2c20"/><circle cx="584" cy="370" r="26" fill="#4a2c20"/>` +
    `<path d="M440 470 Q512 540 584 470" fill="none" stroke="#4a2c20" stroke-width="14" stroke-linecap="round"/>` +
    `<rect x="352" y="590" width="320" height="260" rx="90" fill="#c2416b" stroke="#4a2c20" stroke-width="14"/>` +
    `<text x="512" y="940" font-family="Arial" font-size="42" text-anchor="middle" fill="#3b2e4a">${esc(traits.skin_theme)} (demo)</text></svg>`;
  return { data: Buffer.from(svg), mimeType: "image/svg+xml" };
}

// ---------------------------------------------------------------- cuota
export async function getQuota(userId: string, garmentSlug: string) {
  const since = new Date(Date.now() - WINDOW_MS);
  const recent = await prisma.aiAttempt.findMany({
    where: { userId, garmentSlug, createdAt: { gt: since } },
    orderBy: { createdAt: "asc" },
    select: { createdAt: true },
  });
  return {
    garment_slug: garmentSlug,
    limit: AI_ATTEMPTS_PER_GARMENT,
    used: recent.length,
    remaining: Math.max(0, AI_ATTEMPTS_PER_GARMENT - recent.length),
    // El intento más antiguo de la ventana es el próximo en liberarse
    next_release_at: recent.length ? new Date(recent[0].createdAt.getTime() + WINDOW_MS) : null,
  };
}

/**
 * Reserva un intento de forma atómica: un bloqueo consultivo por (usuario, prenda) serializa
 * solicitudes simultáneas, así dos clics a la vez no superan el límite.
 */
async function reserveAttempt(userId: string, garmentSlug: string) {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`ai:${userId}:${garmentSlug}`}))`;
    const since = new Date(Date.now() - WINDOW_MS);
    const recent = await tx.aiAttempt.findMany({
      where: { userId, garmentSlug, createdAt: { gt: since } },
      orderBy: { createdAt: "asc" },
      select: { createdAt: true },
    });
    if (recent.length >= AI_ATTEMPTS_PER_GARMENT) {
      const releaseAt = new Date(recent[0].createdAt.getTime() + WINDOW_MS);
      throw new ApiError(429, `Usaste tus ${AI_ATTEMPTS_PER_GARMENT} intentos para esta prenda en las últimas 24 horas.`, {
        next_release_at: releaseAt,
      });
    }
    return tx.aiAttempt.create({ data: { userId, garmentSlug } });
  });
}

// ---------------------------------------------------------------- generación
export function publicDesign(g: {
  id: string;
  status: string;
  technique: Technique;
  attributes: Prisma.JsonValue;
  imageKey: string | null;
  error?: string | null;
  completedAt: Date | null;
  createdAt: Date;
  creator?: { name: string } | null;
}) {
  return {
    id: g.id,
    status: g.status,
    technique: g.technique,
    traits: g.attributes as Traits,
    image_url: g.imageKey ? `/api/v1/ai/designs/${g.id}/image` : null,
    error: g.status === "FAILED" ? (g.error ?? null) : null,
    // Solo el nombre de pila del autor: nunca el correo
    author: g.creator?.name ? g.creator.name.split(" ")[0] : null,
    created_at: g.completedAt ?? g.createdAt,
  };
}

export async function generateDesign(user: SessionUser, raw: unknown) {
  const input = designRequestSchema.parse(raw);
  const garment = GARMENT_MODELS.find((g) => g.slug === input.garment_slug && g.line === "ADULTO");
  if (!garment) throw new ApiError(422, "Prenda no disponible para diseño con IA");
  if (!garment.techniques.includes(input.technique)) throw new ApiError(422, `La ${garment.name.toLowerCase()} no admite esa técnica`);

  const traits = input.traits as Traits;
  const prompt = buildPrompt(traits, input.technique);
  const provider = isMockProvider() ? "mock" : model();
  const promptHash = createHash("sha256").update(`${provider}\n${prompt}`).digest("hex");

  // Caché: si alguien ya generó esta combinación, se entrega sin gastar intento.
  const existing = await prisma.aiAvatarGeneration.findUnique({ where: { promptHash } });
  if (existing?.status === "DONE") return { design: existing, cached: true, quota: await getQuota(user.id, garment.slug) };
  if (existing?.status === "PENDING" && Date.now() - existing.updatedAt.getTime() < 120_000) {
    throw new ApiError(409, "Ese diseño se está generando en este momento. Espera unos segundos y recarga la galería.");
  }

  const attempt = await reserveAttempt(user.id, garment.slug);
  let designId: string | null = null;
  try {
    const data = { status: "PENDING" as const, error: null, creatorId: user.id, garmentSlug: garment.slug, technique: input.technique };
    const gen = existing
      ? await prisma.aiAvatarGeneration.update({ where: { id: existing.id }, data })
      : await prisma.aiAvatarGeneration.create({ data: { ...data, promptHash, attributes: traits, prompt, model: provider } });
    designId = gen.id;
    await prisma.aiAttempt.update({ where: { id: attempt.id }, data: { generationId: gen.id } });

    const image = isMockProvider() ? mockImage(traits) : await callGemini(prompt);
    const imageKey = await putImage(image.data, image.mimeType);
    const done = await prisma.aiAvatarGeneration.update({
      where: { id: gen.id },
      data: { status: "DONE", imageKey, mimeType: image.mimeType, completedAt: new Date() },
    });
    return { design: done, cached: false, quota: await getQuota(user.id, garment.slug) };
  } catch (e) {
    // Un fallo no consume intento: se libera la reserva.
    await prisma.aiAttempt.delete({ where: { id: attempt.id } }).catch(() => {});
    if (designId) {
      await prisma.aiAvatarGeneration
        .update({ where: { id: designId }, data: { status: "FAILED", error: e instanceof Error ? e.message.slice(0, 500) : "Error" } })
        .catch(() => {});
    }
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      throw new ApiError(409, "Ese diseño se está generando en este momento. Espera unos segundos y recarga la galería.");
    }
    throw e;
  }
}

// ---------------------------------------------------------------- galería
export async function listGallery(opts: { technique?: Technique; cursor?: string; take?: number }) {
  const take = Math.min(opts.take ?? 24, 48);
  const rows = await prisma.aiAvatarGeneration.findMany({
    where: { status: "DONE", isPublic: true, ...(opts.technique ? { technique: opts.technique } : {}) },
    orderBy: [{ completedAt: "desc" }, { id: "desc" }],
    take: take + 1,
    ...(opts.cursor ? { cursor: { id: opts.cursor }, skip: 1 } : {}),
    include: { creator: { select: { name: true } } },
  });
  const page = rows.slice(0, take);
  return { items: page.map(publicDesign), next_cursor: rows.length > take ? page[page.length - 1].id : null };
}

export async function getDesign(id: string) {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  return prisma.aiAvatarGeneration.findUnique({ where: { id }, include: { creator: { select: { name: true } } } });
}
