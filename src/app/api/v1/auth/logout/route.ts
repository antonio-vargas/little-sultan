import { NextResponse } from "next/server";
import { logout } from "@/server/auth";

export const dynamic = "force-dynamic";

/** POST /api/v1/auth/logout — cierra la sesión (formulario POST, nunca GET). */
export async function POST(req: Request) {
  await logout();
  return NextResponse.redirect(new URL("/", process.env.APP_URL ?? req.url), 303);
}
