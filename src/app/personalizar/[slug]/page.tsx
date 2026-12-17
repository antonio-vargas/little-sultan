import { notFound, redirect } from "next/navigation";
import { getCatalog, getManifest } from "@/server/manifest";
import { Configurator } from "@/components/Configurator";

export const dynamic = "force-dynamic";

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ color?: string; talla?: string; skin?: string }>;
}) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const [catalog, manifest] = await Promise.all([getCatalog(), getManifest()]);
  const garment = catalog.find((g) => g.slug === slug);
  if (!garment) notFound();
  // La línea adulta usa el diseñador con IA
  if (garment.line === "ADULTO") redirect(`/disenar?prenda=${garment.slug}`);
  return (
    <Configurator
      garment={garment}
      models={catalog.filter((g) => g.line === "BEBE").map((g) => ({ slug: g.slug, name: g.name }))}
      manifest={manifest}
      initialColor={sp.color}
      initialSize={sp.talla}
      initialSkin={sp.skin}
    />
  );
}
