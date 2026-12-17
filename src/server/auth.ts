import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { prisma } from "./db";
import { ApiError } from "./http";

/**
 * Registro e inicio de sesión con Google (OAuth 2.0 + OpenID Connect, flujo "authorization code"
 * con PKCE). Sin dependencias externas: el intercambio del código ocurre servidor-a-servidor por TLS.
 * La cookie de sesión guarda un token aleatorio; la base de datos solo guarda su hash.
 */
export const SESSION_COOKIE = "ian_session";
const OAUTH_COOKIE = "ian_oauth";
const SESSION_DAYS = 30;

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
const b64url = (b: Buffer) => b.toString("base64url");

function appUrl() {
  return (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
}
const redirectUri = () => `${appUrl()}/api/v1/auth/google/callback`;
const secure = () => appUrl().startsWith("https://");

/** Solo rutas internas: evita redirecciones abiertas a otros dominios. */
export function safeNext(next: string | null | undefined): string {
  return next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : "/";
}

function googleConfig() {
  const id = process.env.GOOGLE_CLIENT_ID;
  const secret = process.env.GOOGLE_CLIENT_SECRET;
  if (!id || !secret) throw new ApiError(503, "El ingreso con Google no está configurado (faltan GOOGLE_CLIENT_ID y GOOGLE_CLIENT_SECRET).");
  return { id, secret };
}

/** Paso 1: URL de consentimiento de Google + cookie temporal con state y verificador PKCE. */
export async function startGoogleLogin(next: string | null): Promise<string> {
  const { id } = googleConfig();
  const state = b64url(randomBytes(24));
  const verifier = b64url(randomBytes(48));
  const challenge = b64url(createHash("sha256").update(verifier).digest());
  (await cookies()).set(OAUTH_COOKIE, JSON.stringify({ state, verifier, next: safeNext(next) }), {
    httpOnly: true,
    sameSite: "lax",
    secure: secure(),
    path: "/api/v1/auth",
    maxAge: 600,
  });
  const q = new URLSearchParams({
    client_id: id,
    redirect_uri: redirectUri(),
    response_type: "code",
    scope: "openid email profile",
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
    prompt: "select_account",
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${q}`;
}

interface GoogleProfile {
  sub: string;
  email: string;
  email_verified: boolean;
  name?: string;
  picture?: string;
}

/** Paso 2: valida state, canjea el código y crea/actualiza el usuario y su sesión. */
export async function finishGoogleLogin(params: URLSearchParams): Promise<string> {
  const { id, secret } = googleConfig();
  const jar = await cookies();
  const raw = jar.get(OAUTH_COOKIE)?.value;
  jar.delete({ name: OAUTH_COOKIE, path: "/api/v1/auth" });
  if (params.get("error")) throw new ApiError(400, "Cancelaste el ingreso con Google.");
  let saved: { state: string; verifier: string; next: string };
  try {
    saved = JSON.parse(raw ?? "");
  } catch {
    throw new ApiError(400, "La sesión de ingreso expiró. Vuelve a intentarlo.");
  }
  const code = params.get("code");
  if (!code || params.get("state") !== saved.state) throw new ApiError(400, "Solicitud de ingreso inválida.");

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: id,
      client_secret: secret,
      redirect_uri: redirectUri(),
      grant_type: "authorization_code",
      code_verifier: saved.verifier,
    }),
    signal: AbortSignal.timeout(15_000),
  });
  const token = await tokenRes.json().catch(() => null);
  if (!tokenRes.ok || !token?.access_token) throw new ApiError(502, "Google no aceptó el código de ingreso.");

  const infoRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: { authorization: `Bearer ${token.access_token}` },
    signal: AbortSignal.timeout(15_000),
  });
  const profile = (await infoRes.json().catch(() => null)) as GoogleProfile | null;
  if (!infoRes.ok || !profile?.sub || !profile.email) throw new ApiError(502, "No se pudo leer tu perfil de Google.");
  if (!profile.email_verified) throw new ApiError(403, "Tu correo de Google no está verificado.");

  const email = profile.email.toLowerCase();
  const user = await prisma.user.upsert({
    where: { googleSub: profile.sub },
    update: { email, name: profile.name ?? email, avatarUrl: profile.picture ?? null, lastLoginAt: new Date() },
    create: { googleSub: profile.sub, email, name: profile.name ?? email, avatarUrl: profile.picture ?? null },
  });
  await createSession(user.id);
  return saved.next;
}

export async function createSession(userId: string) {
  const token = b64url(randomBytes(32));
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await prisma.session.create({ data: { tokenHash: sha256(token), userId, expiresAt } });
  (await cookies()).set(SESSION_COOKIE, token, { httpOnly: true, sameSite: "lax", secure: secure(), path: "/", expires: expiresAt });
}

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
}

/** Usuario de la cookie de sesión, o null. Usable en Server Components y Route Handlers. */
export async function getCurrentUser(): Promise<SessionUser | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const session = await prisma.session.findUnique({ where: { tokenHash: sha256(token) }, include: { user: true } });
  if (!session || session.expiresAt < new Date()) return null;
  const { id, email, name, avatarUrl } = session.user;
  return { id, email, name, avatarUrl };
}

export async function requireUser(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) throw new ApiError(401, "Ingresa con Google para generar diseños.");
  return user;
}

export async function logout() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await prisma.session.deleteMany({ where: { tokenHash: sha256(token) } });
  jar.delete(SESSION_COOKIE);
}
