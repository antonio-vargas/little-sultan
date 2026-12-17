import { handle, json } from "@/server/http";
import { transitionOrder } from "@/server/orders";

export const PATCH = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const actor = req.headers.get("x-workshop-user") ?? "taller";
  const o = await transitionOrder(id, await req.json(), actor);
  return json({ id: o.id, production_status: o.productionStatus });
});
