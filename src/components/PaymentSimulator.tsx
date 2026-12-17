"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

interface Delivery {
  attempt: number;
  http: number;
  body: { status?: string; error?: string; order_status?: string };
}

export function PaymentSimulator({ sessionId, orderId, disabled }: { sessionId: string; orderId: string; disabled: boolean }) {
  const router = useRouter();
  const [retry, setRetry] = useState(true);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ event_id: string; deliveries: Delivery[] } | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function pay(outcome: "approve" | "decline") {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/payments/simulate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ session_id: sessionId, outcome, retries: retry ? 1 : 0 }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setResult(data);
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-6 space-y-3">
      {!result && (
        <>
          <div className="rounded-2xl border border-dashed border-line p-3 font-mono text-sm text-muted">4242 4242 4242 4242 · 12/34 · 123</div>
          <label className="flex items-center gap-2 text-xs font-semibold text-muted">
            <input type="checkbox" checked={retry} onChange={(e) => setRetry(e.target.checked)} className="accent-brand" />
            Simular reintento de red (el webhook se envía 2 veces)
          </label>
          <button disabled={busy || disabled} onClick={() => pay("approve")} className="w-full rounded-full bg-brand py-3 font-bold text-white disabled:opacity-50">
            {busy ? "Procesando…" : "Pagar"}
          </button>
          <button disabled={busy || disabled} onClick={() => pay("decline")} className="w-full rounded-full border border-line py-3 font-bold disabled:opacity-50">
            Simular rechazo
          </button>
        </>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
      {result && (
        <div className="space-y-3">
          <div className="rounded-2xl bg-cream p-3 text-xs">
            <p className="font-bold">Evento {result.event_id}</p>
            {result.deliveries.map((d) => (
              <p key={d.attempt} className="font-mono">
                Intento {d.attempt}: HTTP {d.http} → {d.body.status ?? d.body.error}
                {d.body.order_status ? ` (${d.body.order_status})` : ""}
              </p>
            ))}
          </div>
          <a href={`/pedido/${orderId}`} className="block rounded-full bg-ink py-3 text-center font-bold text-cream">
            Ver mi pedido
          </a>
        </div>
      )}
      {disabled && !result && (
        <a href={`/pedido/${orderId}`} className="block text-center text-sm font-bold underline">Ver estado del pedido</a>
      )}
    </div>
  );
}
