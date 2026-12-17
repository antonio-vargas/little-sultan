import type { Metadata } from "next";
import { getCatalog } from "@/server/manifest";
import { getCurrentUser } from "@/server/auth";
import { getDesign, getQuota, publicDesign } from "@/server/gemini";
import { AiDesigner } from "@/components/AiDesigner";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Diseña con IA · Little Sultan" };

export default async function DesignPage({ searchParams }: { searchParams: Promise<{ prenda?: string; diseno?: string }> }) {
  const sp = await searchParams;
  const [catalog, user] = await Promise.all([getCatalog(), getCurrentUser()]);
  const garments = catalog.filter((g) => g.line === "ADULTO");
  const slug = garments.find((g) => g.slug === sp.prenda)?.slug ?? garments[0].slug;
  const found = sp.diseno ? await getDesign(sp.diseno) : null;
  const design = found && found.status === "DONE" && found.isPublic ? publicDesign(found) : null;
  const quota = user ? await getQuota(user.id, slug) : null;
  return (
    <AiDesigner
      garments={garments}
      user={user ? { name: user.name } : null}
      initialSlug={slug}
      initialDesign={design}
      initialQuota={quota}
    />
  );
}
