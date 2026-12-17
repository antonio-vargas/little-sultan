import { NextResponse } from "next/server";
import { finishGoogleLogin } from "@/server/auth";
import { ApiError } from "@/server/http";

export const dynamic = "force-dynamic";

/** GET /api/v1/auth/google/callback — Google vuelve aquí con ?code&state. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const base = process.env.APP_URL ?? url.origin;
  try {
    const next = await finishGoogleLogin(url.searchParams);
    return NextResponse.redirect(new URL(next, base));
  } catch (e) {
    const msg = e instanceof ApiError ? e.message : "No se pudo completar el ingreso.";
    if (!(e instanceof ApiError)) console.error(e);
    return NextResponse.redirect(new URL(`/ingresar?error=${encodeURIComponent(msg)}`, base));
  }
}
