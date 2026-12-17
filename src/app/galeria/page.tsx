import type { Metadata } from "next";
import Link from "next/link";
import { listGallery } from "@/server/gemini";
import { TECHNIQUE_LABELS, type Technique } from "@/lib/garments";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Galería de diseños · Little Sultan" };

export default async function GalleryPage({ searchParams }: { searchParams: Promise<{ tecnica?: string; desde?: string }> }) {
  const sp = await searchParams;
  const technique = sp.tecnica === "BORDADO" || sp.tecnica === "SERIGRAFIA" ? (sp.tecnica as Technique) : undefined;
  const { items, next_cursor } = await listGallery({ technique, cursor: sp.desde, take: 24 });
  const href = (t?: Technique) => (t ? `/galeria?tecnica=${t}` : "/galeria");

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold">Galería de diseños</h1>
          <p className="text-sm text-muted">Personajes creados por la comunidad. Elige uno y llévalo en tu polo, gorra o pantalón: no gasta tus intentos.</p>
        </div>
        <Link href="/disenar" className="rounded-full bg-brand px-5 py-2.5 font-bold text-white hover:bg-brand-dark">✨ Crear el mío</Link>
      </div>

      <nav className="mt-5 flex gap-2 text-sm font-bold" aria-label="Filtrar por técnica">
        {[undefined, "BORDADO", "SERIGRAFIA"].map((t) => (
          <Link
            key={t ?? "all"}
            href={href(t as Technique | undefined)}
            aria-current={technique === t ? "true" : undefined}
            className={`rounded-full px-4 py-1.5 ${technique === t ? "bg-ink text-cream" : "bg-paper shadow-sm hover:bg-rosa/60"}`}
          >
            {t ? TECHNIQUE_LABELS[t as Technique] : "Todos"}
          </Link>
        ))}
      </nav>

      {items.length === 0 ? (
        <p className="mt-12 text-center text-muted">Aún no hay diseños aquí. ¡Sé el primero en crear uno!</p>
      ) : (
        <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {items.map((d) => (
            <li key={d.id} className="group rounded-[var(--radius-blob)] bg-paper p-2.5 shadow-sm transition hover:-translate-y-1 hover:shadow-[var(--shadow-soft)]">
              <Link href={`/disenar?diseno=${d.id}`} className="block">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={d.image_url ?? ""} alt={`Personaje: ${d.traits.skin_theme}, cabello ${d.traits.hair_style} ${d.traits.hair_color}`} loading="lazy" className="aspect-square w-full rounded-[1.6rem] bg-white object-contain" />
                <div className="px-1.5 pb-1 pt-2">
                  <p className="font-bold capitalize leading-tight">{d.traits.skin_theme}</p>
                  <p className="text-xs text-muted">
                    {TECHNIQUE_LABELS[d.technique]}
                    {d.author && ` · por ${d.author}`}
                  </p>
                  <span className="mt-2 inline-block rounded-full bg-rosa px-3 py-1 text-xs font-bold text-brand group-hover:bg-brand group-hover:text-white">Usar este diseño</span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {next_cursor && (
        <div className="mt-8 text-center">
          <Link href={`/galeria?${new URLSearchParams({ ...(technique ? { tecnica: technique } : {}), desde: next_cursor })}`} className="rounded-full bg-paper px-5 py-2.5 font-bold shadow-sm">
            Ver más
          </Link>
        </div>
      )}
    </div>
  );
}
