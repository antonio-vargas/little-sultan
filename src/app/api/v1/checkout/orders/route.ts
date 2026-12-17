import { handle, json } from "@/server/http";
import { createOrder } from "@/server/orders";

export const POST = handle(async (req: Request) => json(await createOrder(await req.json()), { status: 201 }));
