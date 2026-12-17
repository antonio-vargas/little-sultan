import { PRODUCTION_LABELS } from "@/lib/format";

const FLOW = ["PENDIENTE_MATRIZ", "EN_BORDADO", "CONTROL_CALIDAD", "EMPACADO", "ENVIADO"];

export function StatusTimeline({ status }: { status: string }) {
  const idx = FLOW.indexOf(status);
  return (
    <ol className="grid grid-cols-5 gap-1">
      {FLOW.map((s, i) => (
        <li key={s} className="text-center">
          <div className={`mx-auto h-2 rounded-full ${i <= idx ? "bg-brand" : "bg-rosa"}`} />
          <span className={`mt-1 block text-[10px] font-bold leading-tight sm:text-xs ${i <= idx ? "text-ink" : "text-muted"}`}>{PRODUCTION_LABELS[s]}</span>
        </li>
      ))}
    </ol>
  );
}
