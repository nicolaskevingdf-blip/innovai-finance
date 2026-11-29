import Link from "next/link";
import clsx from "clsx";
import { AlertTriangle, CheckCircle2, ChevronRight, FileSpreadsheet, FileText, Loader2, MessageSquareText, Mic, XCircle } from "lucide-react";
import { Money } from "@/components/ui";
import { fmtDate } from "@/lib/finance/dates";
import { CLASS_LABEL, KIND_LABEL, SOURCE_LABEL, STATUS_LABEL, isStatement, type InboxRow, type InboxStatus } from "@/lib/intelligence/types";

const KIND_ICON = { document: FileText, text: MessageSquareText, voice: Mic, statement: FileSpreadsheet };
const STATUS_TONE: Record<InboxStatus, string> = {
  pending: "bg-surface-3 text-muted", processing: "bg-info-soft text-info", ready: "bg-lime-soft text-lime",
  confirmed: "bg-surface-3 text-fg/80", discarded: "bg-surface-3 text-faint", error: "bg-neg-soft text-neg",
};
const STATUS_ICON: Partial<Record<InboxStatus, typeof CheckCircle2>> = { confirmed: CheckCircle2, discarded: XCircle, error: AlertTriangle, processing: Loader2 };
const CONF = { high: { l: "Confiança alta", c: "text-lime" }, medium: { l: "Confiança média", c: "text-warn" }, low: { l: "Confira com atenção", c: "text-warn" } };

export function StatusChip({ s }: { s: InboxStatus }) {
  const I = STATUS_ICON[s];
  return <span className={clsx("inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-0.5 text-[11.5px] font-medium", STATUS_TONE[s])}>{I && <I size={12} className={s === "processing" ? "animate-spin" : ""} />}{STATUS_LABEL[s]}</span>;
}

export const fmtWhen = (iso: string) => {
  const d = new Date(iso);
  return `${fmtDate(iso.slice(0, 10))} ${d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" })}`;
};

/** Linha da caixa de entrada: compacta no celular, com o essencial para decidir. */
export function InboxItemRow({ it, base, names }: { it: InboxRow; base: string; names: Map<string, string> }) {
  const Icon = KIND_ICON[it.kind];
  const s = it.suggestion && !isStatement(it.suggestion) ? it.suggestion : null;
  const st = isStatement(it.suggestion) ? it.suggestion : null;
  const title = it.title || it.input_text || KIND_LABEL[it.kind];
  const cat = s?.categoryId ? names.get(s.categoryId) : null;
  const pay = s?.cardId ? names.get(s.cardId) : s?.accountId ? names.get(s.accountId) : null;
  const amount = it.amount != null ? Math.round(Number(it.amount) * 100) : null;
  const income = s?.type === "income";
  return (
    <li>
      <Link href={`${base}/inteligencia/caixa/${it.id}`} className="flex items-start gap-3 px-4 py-3.5 transition hover:bg-surface-2 sm:px-5" data-testid="inbox-row">
        <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl bg-surface-3 text-muted"><Icon size={17} /></span>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="truncate text-[14.5px] font-medium">{title}</div>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-faint">
                <span>{KIND_LABEL[it.kind]}</span>
                {it.classification && <span>· {CLASS_LABEL[it.classification]}</span>}
                {it.occurred_on && <span>· {fmtDate(it.occurred_on)}</span>}
                {st && <span>· {st.lines.length} linhas</span>}
              </div>
            </div>
            {amount ? <Money c={income ? amount : -amount} tone="auto" className="shrink-0 text-[14.5px] font-semibold" /> : null}
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[12px]">
            <StatusChip s={it.status} />
            {cat && <span className="rounded-md bg-surface-3 px-2 py-0.5 text-muted">{cat}{s?.category?.source ? <span className="text-faint"> · {SOURCE_LABEL[s.category.source]}</span> : null}</span>}
            {pay && <span className="rounded-md bg-surface-3 px-2 py-0.5 text-muted">{pay}</span>}
            {it.confidence && ["ready", "pending"].includes(it.status) && <span className={CONF[it.confidence].c}>{CONF[it.confidence].l}</span>}
            {s?.duplicates?.length ? <span className="text-warn">possível duplicidade</span> : null}
            <span className="ml-auto text-faint">Recebido {fmtWhen(it.received_at)}</span>
          </div>
        </div>
        <ChevronRight size={16} className="mt-2 shrink-0 text-faint" />
      </Link>
    </li>
  );
}
