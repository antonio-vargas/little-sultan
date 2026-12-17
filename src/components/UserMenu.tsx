import Link from "next/link";
import { getCurrentUser } from "@/server/auth";

/** Sesión en la cabecera: foto y salir, o enlace para ingresar con Google. */
export async function UserMenu() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <Link href="/ingresar" className="rounded-full px-3 py-2 hover:bg-rosa/60">
        Ingresar
      </Link>
    );
  }
  return (
    <details className="relative">
      <summary className="flex cursor-pointer list-none items-center gap-2 rounded-full px-2 py-1.5 hover:bg-rosa/60" aria-label="Mi cuenta">
        {user.avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={user.avatarUrl} alt="" referrerPolicy="no-referrer" className="h-7 w-7 rounded-full" />
        ) : (
          <span className="grid h-7 w-7 place-items-center rounded-full bg-lavanda text-xs">{user.name[0]}</span>
        )}
        <span className="hidden max-w-24 truncate md:inline">{user.name.split(" ")[0]}</span>
      </summary>
      <div className="absolute right-0 mt-2 w-52 rounded-2xl bg-paper p-2 text-sm shadow-[var(--shadow-soft)]">
        <p className="truncate px-3 py-1 text-xs text-muted">{user.email}</p>
        <form action="/api/v1/auth/logout" method="post">
          <button type="submit" className="w-full rounded-xl px-3 py-2 text-left font-bold hover:bg-rosa/60">Cerrar sesión</button>
        </form>
      </div>
    </details>
  );
}
