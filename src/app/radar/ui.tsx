import clsx from "clsx";
import { Check, CircleDashed, Crown, ExternalLink, Minus, X } from "lucide-react";
import { EVIDENCE_LABEL, STATUS_LABEL, type Evidence, type SupportStatus } from "@/lib/radar/model";

const STATUS_STYLE: Record<SupportStatus, string> = {
  yes: "border-lime/40 bg-lime-soft text-lime",
  premium: "border-info/40 bg-info-soft text-info",
  partial: "border-warn/40 bg-warn-soft text-warn",
  no: "border-neg/30 bg-neg-soft text-neg",
  unconfirmed: "border-dashed border-line-strong bg-transparent text-faint",
};
const STATUS_ICON: Record<SupportStatus, React.ComponentType<{ size?: number }>> = { yes: Check, premium: Crown, partial: Minus, no: X, unconfirmed: CircleDashed };

/** Indicador visual de suporte a um recurso. Ícone + cor, para não depender só da cor. */
export function StatusChip({ status, compact }: { status: SupportStatus; compact?: boolean }) {
  const Icon = STATUS_ICON[status];
  return (
    <span title={STATUS_LABEL[status]} className={clsx("inline-flex items-center gap-1 rounded-md border font-medium whitespace-nowrap", compact ? "size-7 justify-center" : "px-2 py-0.5 text-[12px]", STATUS_STYLE[status])}>
      <Icon size={compact ? 14 : 12} />{!compact && STATUS_LABEL[status]}
      {compact && <span className="sr-only">{STATUS_LABEL[status]}</span>}
    </span>
  );
}

export function EvidenceTag({ evidence }: { evidence: Evidence }) {
  const tone = evidence === "confirmed" ? "text-lime" : evidence === "hypothesis" || evidence === "user_opinion" ? "text-warn" : "text-muted";
  return <span className={clsx("text-[11.5px] font-medium", tone)}>{EVIDENCE_LABEL[evidence]}</span>;
}

export function SourceLink({ url, label }: { url: string | null; label?: string }) {
  if (!url) return <span className="text-[12px] text-faint">Sem fonte</span>;
  let host = url;
  try { host = new URL(url).hostname.replace(/^www\./, ""); } catch { /* mantém a URL */ }
  return <a href={url} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex min-w-0 items-center gap-1 text-[12px] text-lime hover:underline"><ExternalLink size={11} className="shrink-0" /><span className="truncate">{label ?? host}</span></a>;
}

export function Kpi({ label, value, hint, tone }: { label: string; value: React.ReactNode; hint?: string; tone?: "lime" | "warn" }) {
  return (
    <div className="card p-4">
      <div className="text-[12px] text-faint">{label}</div>
      <div className={clsx("num mt-1 text-[26px] font-semibold leading-none", tone === "lime" && "text-lime", tone === "warn" && "text-warn")}>{value}</div>
      {hint && <div className="mt-1.5 text-[11.5px] text-faint">{hint}</div>}
    </div>
  );
}

/** Barra horizontal simples (leve, sem biblioteca de gráficos). */
export function BarRow({ label, value, max, right, tone = "lime" }: { label: React.ReactNode; value: number; max: number; right?: React.ReactNode; tone?: "lime" | "warn" | "info" }) {
  const bg = { lime: "bg-lime", warn: "bg-warn", info: "bg-info" }[tone];
  return (
    <li className="py-2">
      <div className="flex items-center justify-between gap-3 text-[13.5px]"><span className="min-w-0 truncate">{label}</span><span className="num shrink-0 text-muted">{right ?? value}</span></div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-3"><div className={clsx("h-full rounded-full", bg)} style={{ width: `${max ? Math.max(4, (value / max) * 100) : 0}%` }} /></div>
    </li>
  );
}

export const fmtDay = (d: string | null) => (d ? d.slice(8, 10) + "/" + d.slice(5, 7) + "/" + d.slice(0, 4) : "—");
