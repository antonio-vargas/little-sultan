import { NextResponse } from "next/server";
import { ZodError } from "zod";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

export function json(data: unknown, init?: ResponseInit) {
  return NextResponse.json(data, init);
}

/** Envuelve un handler para traducir errores de validación/negocio a respuestas JSON coherentes. */
export function handle<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      return await fn(...args);
    } catch (e) {
      if (e instanceof ApiError) return json({ error: e.message, details: e.details }, { status: e.status });
      if (e instanceof ZodError) {
        return json(
          { error: "Datos inválidos", details: e.issues.map((i) => ({ path: i.path.join("."), message: i.message })) },
          { status: 422 },
        );
      }
      console.error(e);
      return json({ error: "Error interno" }, { status: 500 });
    }
  };
}

export const money = (n: number) => Math.round(n * 100) / 100;
