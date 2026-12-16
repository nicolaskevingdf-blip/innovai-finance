import Link from "next/link";
import clsx from "clsx";
import { ChevronDown, ChevronLeft, ChevronRight, CreditCard, Plus } from "lucide-react";
import { getWorkspace } from "@/lib/data/workspace";
import { loadLedger } from "@/lib/data/ledger";
import { queryBillsDue, type TxRow } from "@/lib/data/tx-query";
import { billsTotals, cardInvoicesDue, INVOICE_STATUS_LABEL, type CardDue } from "@/lib/finance/bills";
import { addDays, addMonths, fmtDate, fmtMonth, monthEnd, monthStart, weekday } from "@/lib/finance/dates";
import { formatBRL } from "@/lib/finance/money";
import { Card, CardHeader, Empty, Help, Money, PageHeader, Stat } from "@/components/ui";
import { Sheet } from "@/components/client";
import { TransactionForm } from "@/components/tx-form";
import { TxRowItem } from "@/components/tx-row";
import { loadRefs } from "../refs";

export const metadata = { title: "Contas do mês" };

const WD = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const CARD_TONE: Record<CardDue["status"], string> = { open: "text-muted", closed: "text-warn", paid: "text-lime", partial: "text-warn", overdue: "text-neg", future: "text-info" };

function CardDueRow({ c, base }: { c: CardDue; base: string }) {
  return (
    <Link href={`${base}/cartoes?id=${c.cardId}&fatura=${c.invoiceMonth}`} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 transition hover:bg-surface-2">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-muted"><CreditCard size={17} /></span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14.5px]">Fatura {c.cardName}</span>
        <span className="block truncate text-[12.5px] text-faint">Fatura de {fmtMonth(c.invoiceMonth)} · {c.status === "open" || c.status === "future" ? `compras até ${fmtDate(addDays(c.closingDate, -1)).slice(0, 5)} ainda entram` : `fechou ${fmtDate(c.closingDate).slice(0, 5)}`}</span>
      </span>
      <span className="shrink-0 text-right">
        <span className="num block text-[14.5px] font-medium">−{formatBRL(c.total)}</span>
        <span className={clsx("block text-[11.5px]", CARD_TONE[c.status])}>{INVOICE_STATUS_LABEL[c.status]}{c.status === "partial" ? ` · falta ${formatBRL(c.remaining)}` : ""}</span>
      </span>
    </Link>
  );
}

export default async function Page({ params, searchParams }: { params: Promise<{ ws: string }>; searchParams: Promise<{ mes?: string }> }) {
  const [{ ws }, sp] = await Promise.all([params, searchParams]);
  const ctx = await getWorkspace(ws);
  const [refs, L] = await Promise.all([loadRefs(ctx), loadLedger(ws)]);
  const current = monthStart(L.today);
  const month = sp.mes && /^\d{4}-(0[1-9]|1[0-2])$/.test(sp.mes) ? `${sp.mes}-01` : current;
  const from = month, to = monthEnd(month);
  const isCurrent = month === current;
  const next = addMonths(current, 1);
  const monthLabel = fmtMonth(month, true).replace(/^./, (c) => c.toUpperCase()); // "Dezembro de 2026"
  const { rows, overdue } = await queryBillsDue(ws, from, to, isCurrent);
  const cards = cardInvoicesDue(L.cards, L.txs, from, to, L.today);
  const lateCards = isCurrent ? cards.overdue : [];
  const t = billsTotals(rows, cards.inPeriod);
  const lateTotal = overdue.reduce((s, r) => s + r.amount, 0) + lateCards.reduce((s, c) => s + c.remaining, 0);

  // agrupa por dia de vencimento; o que já foi pago fica recolhido em "Já pagas"
  type Group = { bills: TxRow[]; cards: CardDue[] };
  const groupByDay = (bills: TxRow[], cs: CardDue[]) => {
    const days = new Map<string, Group>();
    const day = (d: string) => days.get(d) ?? days.set(d, { bills: [], cards: [] }).get(d)!;
    for (const r of bills) day(r.dueDate ?? r.date).bills.push(r);
    for (const c of cs) day(c.dueDate).cards.push(c);
    return [...days.entries()].sort(([a], [b]) => a.localeCompare(b));
  };
  const pendingDays = groupByDay(rows.filter((r) => r.status !== "paid"), cards.inPeriod.filter((c) => c.status !== "paid"));
  const paidBills = rows.filter((r) => r.status === "paid"), paidCards = cards.inPeriod.filter((c) => c.status === "paid");
  const paidDays = groupByDay(paidBills, paidCards);
  const paidCount = paidBills.length + paidCards.length;
  const paidSum = paidBills.reduce((s, r) => s + r.amount, 0) + paidCards.reduce((s, c) => s + c.total, 0);
  const renderDays = (list: [string, Group][]) => (
    <div className="px-2 py-2">
      {list.map(([d, g]) => {
        const sum = g.bills.reduce((s, r) => s + r.amount, 0) + g.cards.reduce((s, c) => s + c.total, 0);
        return (
          <section key={d} className="mb-1">
            <div className="flex items-center justify-between px-3 pb-1 pt-3 text-[12.5px] text-faint">
              <span>{d === L.today ? "Hoje" : `${fmtDate(d).slice(0, 5)} · ${WD[weekday(d)]}`}</span>
              <span className="num">{formatBRL(sum)}</span>
            </div>
            {g.cards.map((c) => <CardDueRow key={c.cardId + c.invoiceMonth} c={c} base={ctx.base} />)}
            {g.bills.map((r) => <TxRowItem key={r.id} r={r} refs={refs} />)}
          </section>
        );
      })}
    </div>
  );

  const base = `${ctx.base}/contas-do-mes`;
  const href = (m: string) => (m === current ? base : `${base}?mes=${m.slice(0, 7)}`);
  return (
    <>
      <PageHeader title="Contas do mês" subtitle="Tudo o que vence no mês: contas agendadas e o total de cada fatura de cartão."
        actions={ctx.canOperate && <Sheet title="Nova conta a pagar" trigger={<button className="btn-primary btn-sm"><Plus size={16} /> Conta a pagar</button>}><TransactionForm refs={refs} defaultType="expense" defaultStatus="pending" /></Sheet>} />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Link href={href(addMonths(month, -1))} className="btn-secondary btn-sm" aria-label="Mês anterior"><ChevronLeft size={16} /></Link>
        <span className="min-w-40 text-center text-[15px] font-medium">{monthLabel}</span>
        <Link href={href(addMonths(month, 1))} className="btn-secondary btn-sm" aria-label="Próximo mês"><ChevronRight size={16} /></Link>
        <span className="mx-1 h-6 w-px bg-line" />
        <Link href={href(current)} data-active={isCurrent} className="chip">Este mês</Link>
        <Link href={href(next)} data-active={month === next} className="chip">Próximo mês</Link>
      </div>
      {month > current && <p className="-mt-2 mb-4 text-[12.5px] text-faint">Previsão com o que já está lançado: contas agendadas, recorrências e parcelas. A fatura que ainda está aberta pode aumentar com novas compras até o fechamento.</p>}
      <Card className="grid grid-cols-3 gap-4 p-4 sm:p-5">
        <Stat label="Total do mês" value={t.total} />
        <Stat label="Já pago" value={t.paid} tone="lime" />
        <Stat label="Falta pagar" value={t.remaining} help="Contas pendentes e o que falta pagar das faturas que vencem neste mês." />
      </Card>

      {(overdue.length > 0 || lateCards.length > 0) && (
        <Card className="mt-4">
          <CardHeader title={<span className="text-neg">Atrasadas</span>} subtitle={<>Venceram antes deste mês e ainda não foram pagas · <Money c={lateTotal} /></>} />
          <div className="px-2 py-2">
            {lateCards.map((c) => <CardDueRow key={c.cardId + c.invoiceMonth} c={c} base={ctx.base} />)}
            {overdue.map((r) => <TxRowItem key={r.id} r={r} refs={refs} showDue />)}
          </div>
        </Card>
      )}

      <Card className="mt-4">
        <CardHeader title={<span className="inline-flex items-center gap-1.5">Vencimentos <Help>Contas com vencimento no mês que ainda faltam pagar e faturas de cartão pelo dia em que vencem, só com o total. Toque numa conta para pagar ou editar; toque numa fatura para ver as compras. As já pagas ficam recolhidas no fim.</Help></span>} />
        {pendingDays.length ? renderDays(pendingDays) : paidCount ? (
          <p className="px-5 py-5 text-[14px] text-muted">Tudo pago neste mês. Nenhuma conta pendente.</p>
        ) : (
          <Empty title="Nenhuma conta neste mês" text="Cadastre uma conta a pagar com vencimento ou registre compras no cartão para vê-las aqui." />
        )}
        {paidCount > 0 && (
          <details className="group border-t border-line">
            <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-3 text-[13.5px] text-muted hover:text-fg">
              <span>Já pagas ({paidCount})</span>
              <span className="inline-flex items-center gap-2"><Money c={paidSum} /><ChevronDown size={15} className="transition group-open:rotate-180" /></span>
            </summary>
            {renderDays(paidDays)}
          </details>
        )}
      </Card>
    </>
  );
}
