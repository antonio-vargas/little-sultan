import Link from "next/link";
import { getCatalog, getManifest, type CatalogGarment } from "@/server/manifest";
import { listGallery } from "@/server/gemini";
import { composeAvatarSvg, resolveLayers, type AvatarSelection, type Manifest } from "@/lib/avatar/engine";
import { mockupSvg } from "@/lib/mockup";
import { Svg } from "@/components/Svg";
import { formatPrice } from "@/lib/format";
import { GARMENT_COLORS, SIZES, TECHNIQUE_LABELS } from "@/lib/garments";

export const dynamic = "force-dynamic";

const SAMPLES: AvatarSelection[] = [
  { skin_tone: "TONE_02_LIGHT", eye_color: "EYE_BROWN_DARK", hair_style: "HAIR_WAVY_SHORT", hair_color: "HAIR_CHESTNUT_DARK", skin_theme: "SKIN_ROMAN_WARRIOR" },
  { skin_tone: "TONE_05_BROWN", eye_color: "EYE_BROWN_DARK", hair_style: "HAIR_CURLY_AFRO", hair_color: "HAIR_BLACK", skin_theme: "SKIN_ASTRONAUT" },
  { skin_tone: "TONE_01_PORCELAIN", eye_color: "EYE_BLUE", hair_style: "HAIR_PIGTAILS", hair_color: "HAIR_BLONDE", skin_theme: "SKIN_WIZARD" },
  { skin_tone: "TONE_03_WHEAT", eye_color: "EYE_GREEN", hair_style: "HAIR_BANGS", hair_color: "HAIR_RED", skin_theme: "SKIN_DINOSAUR" },
  { skin_tone: "TONE_04_CINNAMON", eye_color: "EYE_HONEY", hair_style: "HAIR_STRAIGHT_SHORT", hair_color: "HAIR_CHESTNUT_LIGHT", skin_theme: "SKIN_ZOMBIE_FRIENDLY" },
  { skin_tone: "TONE_06_EBONY", eye_color: "EYE_BROWN_DARK", hair_style: "HAIR_BABY_FUZZ", hair_color: "HAIR_BLACK", skin_theme: "SKIN_LION" },
  { skin_tone: "TONE_03_WHEAT", eye_color: "EYE_HONEY", hair_style: "HAIR_PIGTAILS", hair_color: "HAIR_CHESTNUT_DARK", skin_theme: "SKIN_SUPERHERO" },
  { skin_tone: "TONE_02_LIGHT", eye_color: "EYE_GREY", hair_style: "HAIR_STRAIGHT_SHORT", hair_color: "HAIR_BLONDE", skin_theme: "SKIN_CHEF" },
];

/** Fondos pastel rotativos para la línea bebé (contrastan ≥ 9:1 con la tinta). */
const PASTELS = ["bg-rosa", "bg-celeste", "bg-menta", "bg-amarillo", "bg-lavanda", "bg-durazno"];
/** Acentos vibrantes de la línea juvenil (siempre con texto en tinta). */
const BRIGHTS = ["bg-lima", "bg-cielo", "bg-sol", "bg-coral"];

type Search = { tipo?: string; color?: string; talla?: string };

const fromPrice = (g: CatalogGarment) => g.basePrice + Math.min(...g.techniques.map((t) => g.techniquePrice[t] ?? 0));

/** Prenda juvenil con un avatar de muestra como diseño. */
function youthMock(manifest: Manifest, g: CatalogGarment | undefined, colorHex: string, sample: AvatarSelection, uid: string) {
  if (!g) return "";
  const zone = g.embroideryZone.sizes.M ?? g.embroideryZone.sizes[g.sizes[0]];
  return mockupSvg({ shape: g.shape, colorHex, zone, layers: resolveLayers(manifest, sample), uid });
}

export default async function Home({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const [fullCatalog, manifest, gallery] = await Promise.all([getCatalog(), getManifest(), listGallery({ take: 8 })]);
  const catalog = fullCatalog.filter((g) => g.line === "BEBE");
  const youth = fullCatalog.filter((g) => g.line === "ADULTO");
  const polo = youth.find((g) => g.slug === "polo");
  const gorra = youth.find((g) => g.slug === "gorra");
  const jogger = youth.find((g) => g.slug === "pantalon");
  const color = GARMENT_COLORS.find((c) => c.code === sp.color)?.code;
  const size = SIZES.find((s) => s === sp.talla);

  const garments = catalog.filter((g) => {
    if (sp.tipo && g.slug !== sp.tipo) return false;
    return g.skus.some((s) => (!color || s.colorCode === color) && (!size || s.size === size) && s.available > 0);
  });

  const qs = (patch: Partial<Search>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...sp, ...patch })) if (v) p.set(k, v);
    const s = p.toString();
    return s ? `/?${s}#bebe` : "/#bebe";
  };
  const skinName = (code: string) => manifest.categories.SKIN_THEME.find((k) => k.code === code)?.displayName;

  return (
    <div className="overflow-x-clip">
      {/* HERO JUVENIL */}
      <section className="mx-auto grid max-w-6xl items-center gap-8 px-4 pb-10 pt-8 md:grid-cols-[1fr_1.1fr] md:pt-14">
        <div>
          <span className="sticker bg-lima">✨ Nuevo · Diseño con IA</span>
          <h1 className="mt-5 font-display text-[3.1rem] font-bold leading-[0.95] tracking-tight md:text-7xl">
            Tu personaje,{" "}
            <span className="relative inline-block">
              <span className="relative z-10">tu estilo.</span>
              <span aria-hidden className="absolute inset-x-[-4px] bottom-1 h-[42%] -rotate-1 rounded-lg bg-lima" />
            </span>
          </h1>
          <p className="mt-5 max-w-md text-lg text-muted">
            Elige cómo es, de qué se viste y la IA lo dibuja. Lo <b className="text-ink">bordamos</b> o lo <b className="text-ink">estampamos</b> en polos,
            gorras y joggers. <span className="whitespace-nowrap">De 4 años a XL.</span>
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/disenar" className="pop rounded-full bg-brand px-7 py-3.5 font-extrabold text-white">
              Crear mi personaje →
            </Link>
            <Link href="/galeria" className="pop rounded-full bg-paper px-7 py-3.5 font-extrabold">
              Ver galería
            </Link>
          </div>
          <ul className="mt-7 flex flex-wrap gap-2 text-xs font-bold">
            {["🧵 Bordado premium", "🎨 Serigrafía full color", "⚡ 3 diseños por prenda al día"].map((t) => (
              <li key={t} className="rounded-full bg-paper px-3 py-1.5 shadow-sm">{t}</li>
            ))}
          </ul>
        </div>

        {/* Bento de prendas */}
        <div className="grid grid-cols-2 gap-3">
          <Link href="/disenar?prenda=polo" className="pop relative col-span-2 overflow-hidden rounded-[2rem] bg-brand p-3 sm:col-span-1 sm:row-span-2">
            <span className="sticker absolute left-3 top-3 z-10 bg-sol [--tilt:-6deg]">🔥 Top ventas</span>
            <Svg markup={youthMock(manifest, polo, "#F7F6F2", SAMPLES[0], "hp")} className="mx-auto aspect-square w-full max-w-xs" />
            <p className="flex items-baseline justify-between px-2 font-display text-xl font-semibold text-white">
              Polos <span className="text-sm font-bold text-white/90">desde {polo ? formatPrice(fromPrice(polo)) : ""}</span>
            </p>
          </Link>
          <Link href="/disenar?prenda=gorra" className="pop relative overflow-hidden rounded-[2rem] bg-lima p-2">
            <span className="sticker absolute right-2 top-2 z-10 bg-paper text-[10px] [--tilt:5deg]">Nuevo</span>
            <Svg markup={youthMock(manifest, gorra, "#26252B", SAMPLES[1], "hg")} className="aspect-square w-full" />
            <p className="px-2 pb-1 font-display text-lg font-semibold">Gorras</p>
          </Link>
          <Link href="/disenar?prenda=pantalon" className="pop relative overflow-hidden rounded-[2rem] bg-coral p-2">
            <Svg markup={youthMock(manifest, jogger, "#243A5E", SAMPLES[6], "hj")} className="aspect-square w-full" />
            <p className="px-2 pb-1 font-display text-lg font-semibold">Joggers</p>
          </Link>
        </div>
      </section>

      {/* ELIGE TU LÍNEA */}
      <section className="mx-auto max-w-6xl px-4 py-8">
        <h2 className="font-display text-3xl font-bold">Elige tu línea</h2>
        <div className="no-scrollbar -mx-4 mt-5 flex snap-x gap-4 overflow-x-auto px-4 pb-3 md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0">
          {[
            { href: "/disenar?prenda=polo", bg: "bg-cielo", title: "Niños", sub: "4 a 14 años", note: "Superhéroes, dinos y astronautas", s: SAMPLES[3] },
            { href: "/disenar", bg: "bg-sol", title: "Jóvenes", sub: "S a XL", note: "Tu versión caricatura, a tu estilo", s: SAMPLES[4] },
            { href: "#bebe", bg: "bg-rosa", title: "Bebé", sub: "0 a 18 meses", note: "Algodón Pima con avatar bordado", s: SAMPLES[5] },
          ].map((l) => (
            <Link key={l.title} href={l.href} className={`pop relative w-[78%] shrink-0 snap-start overflow-hidden rounded-[2rem] ${l.bg} p-5 md:w-auto`}>
              <div className="absolute -bottom-6 -right-6 h-40 w-40">
                <Svg markup={composeAvatarSvg(resolveLayers(manifest, l.s), null, { stitch: true, uid: `ln${l.title}` })} className="h-full w-full" />
              </div>
              <p className="font-display text-3xl font-bold">{l.title}</p>
              <p className="mt-1 inline-block rounded-full bg-paper px-2.5 py-0.5 text-xs font-extrabold">{l.sub}</p>
              <p className="relative mt-3 max-w-[58%] text-sm font-semibold">{l.note}</p>
              <p className="relative mt-8 font-extrabold">Ver →</p>
            </Link>
          ))}
        </div>
      </section>

      {/* CÓMO FUNCIONA */}
      <section className="mx-auto max-w-6xl px-4 py-8">
        <div className="rounded-[2.5rem] bg-ink p-6 text-cream md:p-10">
          <span className="sticker bg-cielo text-ink">¿Cómo funciona?</span>
          <ol className="mt-6 grid gap-6 md:grid-cols-3">
            {[
              ["01", "Arma tu personaje", "Piel, ojos, peinado, contextura y disfraz: vikingo, astronauta, futbolista y más."],
              ["02", "La IA lo dibuja", "En segundos tienes una caricatura lista para bordar o estampar. Tienes 3 intentos por prenda cada 24 h."],
              ["03", "Lo producimos", "Bordado o serigrafía en nuestro taller y te lo enviamos en 3 a 5 días hábiles."],
            ].map(([n, title, body]) => (
              <li key={n}>
                <p className="font-display text-5xl font-bold text-lima">{n}</p>
                <h3 className="mt-2 font-display text-xl font-semibold">{title}</h3>
                <p className="mt-1 text-sm text-cream/80">{body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* GALERÍA */}
      <section className="py-8">
        <div className="mx-auto flex max-w-6xl items-end justify-between gap-3 px-4">
          <div>
            <h2 className="font-display text-3xl font-bold">Recién creados</h2>
            <p className="text-sm text-muted">Toma uno de la galería y llévalo puesto: no gasta tus intentos.</p>
          </div>
          <Link href="/galeria" className="whitespace-nowrap font-extrabold text-brand underline decoration-2 underline-offset-4">Ver todo</Link>
        </div>
        <div className="no-scrollbar mx-auto mt-5 flex max-w-6xl snap-x gap-3 overflow-x-auto px-4 pb-3">
          {gallery.items.length > 0
            ? gallery.items.map((d, i) => (
                <Link key={d.id} href={`/disenar?diseno=${d.id}`} className="pop w-40 shrink-0 snap-start rounded-3xl bg-paper p-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={d.image_url ?? ""} alt={`Personaje ${d.traits.skin_theme}`} loading="lazy" className="aspect-square w-full rounded-2xl bg-white object-contain" />
                  <p className="mt-1.5 truncate px-1 text-sm font-extrabold first-letter:uppercase">{d.traits.skin_theme}</p>
                  <p className={`mx-1 mb-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-extrabold ${BRIGHTS[i % BRIGHTS.length]}`}>{TECHNIQUE_LABELS[d.technique]}</p>
                </Link>
              ))
            : SAMPLES.map((s, i) => (
                <Link key={i} href="/disenar" className="pop w-36 shrink-0 snap-start rounded-3xl bg-paper p-2 text-center">
                  <div className={`aspect-square rounded-2xl ${BRIGHTS[i % BRIGHTS.length]}`}>
                    <Svg markup={composeAvatarSvg(resolveLayers(manifest, s), null, { stitch: true, uid: `g${i}` })} className="h-full w-full" />
                  </div>
                  <p className="mt-1.5 text-xs font-extrabold">{skinName(s.skin_theme)}</p>
                </Link>
              ))}
        </div>
      </section>

      {/* LÍNEA BEBÉ */}
      <section id="bebe" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-10">
        <div className="rounded-[2.5rem] bg-rosa/50 p-4 md:p-8">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <span className="sticker bg-paper">🍼 Línea bebé</span>
              <h2 className="mt-3 font-display text-3xl font-bold">Su primera prenda con su carita bordada</h2>
              <p className="text-sm text-muted">Algodón Pima, tallas de 0 a 18 meses. Arma su avatar y lo bordamos.</p>
            </div>
            <Link href="/personalizar/body-manga-corta" className="pop rounded-full bg-berry px-5 py-2.5 font-extrabold text-white">Crear avatar de bebé</Link>
          </div>

          <div className="no-scrollbar -mx-4 mt-5 flex snap-x gap-3 overflow-x-auto px-4 pb-2 md:mx-0 md:px-0">
            {SAMPLES.map((s, i) => (
              <Link key={i} href={`/personalizar/body-manga-corta?skin=${s.skin_theme}`} className="w-28 shrink-0 snap-start rounded-3xl bg-paper p-1.5 text-center shadow-sm transition hover:-translate-y-1">
                <div className={`aspect-square rounded-[1.25rem] ${PASTELS[i % PASTELS.length]}`}>
                  <Svg markup={composeAvatarSvg(resolveLayers(manifest, s), null, { stitch: true, uid: `s${i}` })} className="h-full w-full" />
                </div>
                <p className="my-1.5 text-xs font-bold">{skinName(s.skin_theme)}</p>
              </Link>
            ))}
          </div>

          <div className="mt-5 space-y-3 rounded-3xl bg-paper p-4 text-sm shadow-sm">
            <FilterRow label="Tipo">
              <Chip href={qs({ tipo: undefined })} active={!sp.tipo}>Todos</Chip>
              {catalog.map((g) => (
                <Chip key={g.slug} href={qs({ tipo: g.slug })} active={sp.tipo === g.slug}>{g.name}</Chip>
              ))}
            </FilterRow>
            <FilterRow label="Color">
              <Chip href={qs({ color: undefined })} active={!color}>Todos</Chip>
              {GARMENT_COLORS.map((c) => (
                <Chip key={c.code} href={qs({ color: c.code })} active={color === c.code}>
                  <span className="mr-1.5 inline-block h-3.5 w-3.5 rounded-full border border-ink/15 align-[-2px]" style={{ background: c.hex }} />
                  {c.name}
                </Chip>
              ))}
            </FilterRow>
            <FilterRow label="Talla">
              <Chip href={qs({ talla: undefined })} active={!size}>Todas</Chip>
              {SIZES.map((s) => (
                <Chip key={s} href={qs({ talla: s })} active={size === s}>{s}</Chip>
              ))}
            </FilterRow>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3">
            {garments.map((g, i) => {
              const pastelColors = GARMENT_COLORS.slice(4);
              const c = GARMENT_COLORS.find((x) => x.code === color) ?? pastelColors[i % pastelColors.length];
              const query = new URLSearchParams({ color: c.code, ...(size ? { talla: size } : {}) }).toString();
              const swatches = [...new Map(g.skus.map((s) => [s.colorCode, s.colorHex])).entries()];
              return (
                <Link key={g.slug} href={`/personalizar/${g.slug}?${query}`} className="group rounded-[1.75rem] bg-paper p-2 shadow-sm transition hover:-translate-y-1 hover:shadow-[var(--shadow-soft)]">
                  <div className={`stitch relative aspect-square rounded-[1.4rem] ${PASTELS[(i + 2) % PASTELS.length]}`}>
                    {g.isMvp && <span className="sticker absolute left-2 top-2 z-10 bg-sol text-[10px]">Favorito</span>}
                    <Svg
                      markup={mockupSvg({ shape: g.shape, colorHex: c.hex, zone: g.embroideryZone.sizes[size ?? "6-12M"], layers: resolveLayers(manifest, SAMPLES[i % SAMPLES.length]), uid: `card${i}` })}
                      className="h-full w-full transition duration-300 group-hover:scale-[1.03]"
                    />
                  </div>
                  <div className="px-2 pb-2 pt-3">
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="font-display text-lg font-semibold leading-tight">{g.name}</h3>
                      <span className="whitespace-nowrap font-extrabold text-berry">{formatPrice(g.basePrice)}</span>
                    </div>
                    <div className="mt-2 flex gap-1" aria-label={`${swatches.length} colores`}>
                      {swatches.map(([code, hex]) => (
                        <span key={code} className="h-3.5 w-3.5 rounded-full border border-ink/15" style={{ background: hex }} />
                      ))}
                    </div>
                  </div>
                </Link>
              );
            })}
            {garments.length === 0 && <p className="col-span-full py-10 text-center text-muted">No hay prendas con stock para ese filtro.</p>}
          </div>
        </div>
      </section>

      {/* CTA FINAL */}
      <section className="mx-auto max-w-6xl px-4 pb-6">
        <div className="pop flex flex-col items-start gap-4 rounded-[2.5rem] bg-sol p-6 md:flex-row md:items-center md:justify-between md:p-8">
          <div>
            <p className="font-display text-3xl font-bold leading-tight">¿Listo para verte en caricatura?</p>
            <p className="text-sm font-semibold">Ingresa con Google y crea hasta 3 diseños por prenda cada día.</p>
          </div>
          <Link href="/disenar" className="whitespace-nowrap rounded-full bg-ink px-7 py-3.5 font-extrabold text-cream">Empezar ahora ✨</Link>
        </div>
      </section>
    </div>
  );
}

function FilterRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-12 shrink-0 text-xs font-extrabold uppercase tracking-wide text-muted">{label}</span>
      <div className="no-scrollbar flex gap-2 overflow-x-auto py-0.5">{children}</div>
    </div>
  );
}

function Chip({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      scroll={false}
      aria-current={active ? "true" : undefined}
      className={`whitespace-nowrap rounded-full px-3.5 py-1.5 font-bold transition ${active ? "bg-ink text-cream" : "bg-cream hover:bg-rosa/70"}`}
    >
      {children}
    </Link>
  );
}
