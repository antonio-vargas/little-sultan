import { getManifest } from "@/server/manifest";
import { handle, json } from "@/server/http";

export const dynamic = "force-dynamic";

export const GET = handle(async () => json(await getManifest()));
