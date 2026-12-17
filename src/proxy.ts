import { NextResponse, type NextRequest } from "next/server";

/** Protege el back-office del taller con Basic Auth (reemplazar por SSO en producción). */
export function proxy(req: NextRequest) {
  const user = process.env.WORKSHOP_USER ?? "taller";
  const pass = process.env.WORKSHOP_PASSWORD ?? "";
  const header = req.headers.get("authorization") ?? "";
  if (pass && header.startsWith("Basic ")) {
    const [u, p] = atob(header.slice(6)).split(":");
    if (u === user && p === pass) {
      const headers = new Headers(req.headers);
      headers.set("x-workshop-user", u);
      return NextResponse.next({ request: { headers } });
    }
  }
  return new NextResponse("Autenticación requerida", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="Taller de bordado", charset="UTF-8"' },
  });
}

export const config = {
  matcher: ["/taller/:path*", "/api/v1/workshop/:path*"],
};
