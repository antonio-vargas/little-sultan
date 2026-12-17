import { getCurrentUser } from "@/server/auth";
import { handle, json } from "@/server/http";

export const dynamic = "force-dynamic";

export const GET = handle(async () => json({ user: await getCurrentUser() }));
