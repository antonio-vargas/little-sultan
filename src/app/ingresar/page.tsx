import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser, safeNext } from "@/server/auth";
import { GoogleIcon } from "@/components/AiDesigner";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Ingresar · Little Sultan" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const sp = await searchParams;
  const next = safeNext(sp.next ?? "/disenar");
  if (await getCurrentUser()) redirect(next);
  const configured = !!process.env.GOOGLE_CLIENT_ID && !!process.env.GOOGLE_CLIENT_SECRET;
  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <div className="rounded-[var(--radius-blob)] bg-paper p-8 text-center shadow-[var(--shadow-soft)]">
        <h1 className="font-display text-3xl font-semibold">Ingresa a Little Sultan</h1>
        <p className="mt-2 text-sm text-muted">Con tu cuenta de Google puedes crear hasta 3 diseños con IA por prenda cada 24 horas.</p>
        {sp.error && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{sp.error.slice(0, 200)}</p>}
        {configured ? (
          <a
            href={`/api/v1/auth/google?next=${encodeURIComponent(next)}`}
            className="mt-6 flex items-center justify-center gap-3 rounded-full border border-line bg-paper py-3 font-bold hover:bg-rosa/40"
          >
            <GoogleIcon /> Continuar con Google
          </a>
        ) : (
          <p className="mt-6 rounded-xl bg-amarillo p-3 text-sm">El ingreso con Google aún no está configurado en este servidor.</p>
        )}
        <p className="mt-4 text-xs text-muted">Solo usamos tu nombre, correo y foto de perfil.</p>
      </div>
    </div>
  );
}
