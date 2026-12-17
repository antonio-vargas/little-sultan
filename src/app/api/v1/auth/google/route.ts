import { NextResponse } from "next/server";
import { startGoogleLogin } from "@/server/auth";
import { handle } from "@/server/http";

export const dynamic = "force-dynamic";

/** GET /api/v1/auth/google?next=/disenar — redirige a la pantalla de consentimiento de Google. */
export const GET = handle(async (req: Request) => {
  const next = new URL(req.url).searchParams.get("next");
  return NextResponse.redirect(await startGoogleLogin(next));
});
