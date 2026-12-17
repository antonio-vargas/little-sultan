"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { PRODUCTION_LABELS } from "@/lib/format";

const FLOW = ["PENDIENTE_MATRIZ", "EN_BORDADO", "CONTROL_CALIDAD", "EMPACADO", "ENVIADO"];

export function WorkshopActions({ orderId, status, qa }: { orderId: string; status: string; qa: { id: string; label: string }[] }) {
  const router = useRouter();
  const next = FLOW[FLOW.indexOf(status) + 1];
  const [checks, setChecks] = useState<Record<string, boolean>>({});
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const needsQa = next === "EMPACADO";
  const qaOk = !needsQa || qa.every((q) => checks[q.id]);

  async function go(to: string) {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/v1/workshop/orders/${orderId}/status`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ to, note: note || undefined, qa: needsQa ? checks : undefined }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      setError([data.error, ...(Array.isArray(data.details) ? data.details : [])].join(" · "));
      return;
    }
    setChecks({});
    setNote("");
    router.refresh();
  }

  if (!next) return <p className="rounded-2xl bg-sage/15 p-3 text-sm font-bold text-sage">Orden enviada ✔</p>;

  return (
    <div className="space-y-3 rounded-3xl border border-line bg-white p-4">
      {needsQa && (
        <div className="space-y-2">
          <p className="text-sm font-bold">Control de calidad (QA pre-envío)</p>
          {qa.map((q) => (
            <label key={q.id} className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="h-5 w-5 accent-brand" checked={!!checks[q.id]} onChange={(e) => setChecks((c) => ({ ...c, [q.id]: e.target.checked }))} />
              {q.label}
            </label>
          ))}
        </div>
      )}
      <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Nota (opcional)" className="w-full rounded-xl border border-line px-3 py-2 text-sm" />
      <button disabled={busy || !qaOk} onClick={() => go(next)} className="w-full rounded-full bg-brand py-3 font-bold text-white disabled:opacity-40">
        {busy ? "Actualizando…" : `Mover a ${PRODUCTION_LABELS[next]} →`}
      </button>
      {status === "PENDIENTE_MATRIZ" && (
        <button disabled={busy} onClick={() => confirm("¿Cancelar la orden?") && go("CANCELADO")} className="w-full text-xs font-semibold text-muted underline">
          Cancelar orden
        </button>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
      <p className="text-[11px] text-muted">Cada cambio de estado notifica automáticamente al cliente.</p>
    </div>
  );
}
