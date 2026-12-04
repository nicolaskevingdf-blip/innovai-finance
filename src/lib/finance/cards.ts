import { addMonths, daysInMonth, iso, parts, type ISODate } from "./dates";
import type { Card, Tx } from "./types";

/**
 * Faturas recebem o nome do MÊS DO VENCIMENTO, como nos bancos ("fatura de dezembro" vence em dezembro).
 *  - Vencimento depois do fechamento (fecha 5, vence 12): fecha e vence no mesmo mês.
 *  - Vencimento antes/no dia do fechamento (fecha 28, vence 10): fecha no mês anterior ao vencimento.
 * Compras a partir do dia de fechamento entram na fatura seguinte. Retorna o 1º dia do mês da fatura.
 */
const dueNextMonth = (closingDay: number, dueDay: number) => dueDay <= closingDay;

/** Dia de fechamento efetivo no mês: fechamento 29 em fevereiro sem dia 29 vira o último dia (28). */
const closingIn = (y: number, m: number, closingDay: number) => {
  const n = iso(y, m, 1);
  const p = parts(n);
  return Math.min(closingDay, daysInMonth(p.y, p.m));
};

export function invoiceMonthFor(purchase: ISODate, closingDay: number, dueDay: number): ISODate {
  const { y, m, d } = parts(purchase);
  const closesIn = d >= closingIn(y, m, closingDay) ? m + 1 : m; // mês em que a fatura desta compra fecha
  return iso(y, closesIn + (dueNextMonth(closingDay, dueDay) ? 1 : 0), 1);
}

/** Data de fechamento da fatura do mês informado. */
export function invoiceClosingDate(invoiceMonth: ISODate, closingDay: number, dueDay: number): ISODate {
  const { y, m } = parts(invoiceMonth);
  const cm = m - (dueNextMonth(closingDay, dueDay) ? 1 : 0);
  return iso(y, cm, closingIn(y, cm, closingDay));
}

/** Vencimento: sempre no mês que dá nome à fatura. */
export function invoiceDueDate(invoiceMonth: ISODate, _closingDay: number, dueDay: number): ISODate {
  const { y, m } = parts(invoiceMonth);
  return iso(y, m, dueDay);
}

/** Divide o total em N parcelas; a diferença de centavos fica na primeira parcela. */
export function splitInstallments(totalCents: number, n: number): number[] {
  if (!Number.isInteger(n) || n < 1) throw new Error("Número de parcelas inválido");
  if (totalCents <= 0) throw new Error("Valor deve ser positivo");
  const base = Math.floor(totalCents / n);
  const rest = totalCents - base * n;
  return Array.from({ length: n }, (_, i) => (i === 0 ? base + rest : base));
}

/**
 * Valor digitado → total da compra e valor de cada parcela.
 * "total": o valor é o total da compra e é dividido (a 1ª parcela absorve os centavos que sobram).
 * "parcela": o valor é o de CADA parcela; o total é parcela × quantidade.
 */
export function installmentAmounts(amountCents: number, n: number, mode: "total" | "parcela"): { total: number; parcels: number[] } {
  if (mode === "parcela" && n > 1) return { total: amountCents * n, parcels: Array(n).fill(amountCents) };
  return { total: amountCents, parcels: splitInstallments(amountCents, n) };
}

export interface InstallmentPlanItem {
  number: number;
  total: number;
  amount: number;
  invoiceMonth: ISODate;
  /** Data de referência da parcela (data da compra deslocada mês a mês). */
  date: ISODate;
}

export function planCardPurchase(params: { purchaseDate: ISODate; totalCents: number; installments: number; closingDay: number; dueDay: number }): InstallmentPlanItem[] {
  const first = invoiceMonthFor(params.purchaseDate, params.closingDay, params.dueDay);
  return splitInstallments(params.totalCents, params.installments).map((amount, i) => ({
    number: i + 1,
    total: params.installments,
    amount,
    invoiceMonth: addMonths(first, i),
    date: addMonths(params.purchaseDate, i),
  }));
}

export type InvoiceStatus = "open" | "closed" | "paid" | "partial" | "overdue" | "future";

export interface Invoice {
  month: ISODate;
  closingDate: ISODate;
  dueDate: ISODate;
  total: number;
  paid: number;
  remaining: number;
  status: InvoiceStatus;
  items: Tx[];
}

/** Monta as faturas de um cartão a partir das compras (expense com cardId) e pagamentos (card_payment). */
export function buildInvoices(card: Card, txs: Tx[], today: ISODate): Invoice[] {
  const byMonth = new Map<string, Invoice>();
  const get = (month: ISODate) => {
    let inv = byMonth.get(month);
    if (!inv) {
      inv = { month, closingDate: invoiceClosingDate(month, card.closingDay, card.dueDay), dueDate: invoiceDueDate(month, card.closingDay, card.dueDay), total: 0, paid: 0, remaining: 0, status: "open", items: [] };
      byMonth.set(month, inv);
    }
    return inv;
  };
  for (const t of txs) {
    if (t.cardId !== card.id || t.status === "canceled" || !t.invoiceMonth) continue;
    if (t.type === "expense" || t.type === "refund") {
      // estorno é crédito na fatura: reduz o total devido
      const inv = get(t.invoiceMonth);
      inv.total += t.type === "refund" ? -t.amount : t.amount;
      inv.items.push(t);
    } else if (t.type === "card_payment" && t.status === "paid") {
      get(t.invoiceMonth).paid += t.amount;
    }
  }
  const currentOpen = invoiceMonthFor(today, card.closingDay, card.dueDay);
  for (const inv of byMonth.values()) {
    inv.remaining = Math.max(0, inv.total - inv.paid);
    if (inv.total > 0 && inv.remaining === 0) inv.status = "paid";
    else if (inv.month > currentOpen) inv.status = "future";
    else if (inv.month === currentOpen) inv.status = "open";
    else if (today > inv.dueDate) inv.status = inv.paid > 0 ? "partial" : "overdue";
    else inv.status = inv.paid > 0 ? "partial" : "closed";
  }
  return [...byMonth.values()].sort((a, b) => a.month.localeCompare(b.month));
}

/** Tag das compras no cartão que o banco não desconta do limite (continuam na fatura). */
export const NO_LIMIT_TAG = "fora-do-limite";
export const consumesLimit = (t: Pick<Tx, "tags">) => !t.tags?.includes(NO_LIMIT_TAG);

/**
 * Limite do cartão, fatura a fatura:
 *  - dívida = compras − estornos − pagamentos (tudo o que ainda será pago);
 *  - comprometido = só o que ocupa limite. O pagamento cobre primeiro as compras “fora do limite”
 *    (que não ocupavam limite) e o restante libera limite;
 *  - ajuste manual (calibrar com o banco) soma ao comprometido.
 */
export function cardLimit(card: Card, txs: Tx[]) {
  const inv = new Map<string, { lim: number; out: number; paid: number }>();
  const get = (m: string) => inv.get(m) ?? inv.set(m, { lim: 0, out: 0, paid: 0 }).get(m)!;
  for (const t of txs) {
    if (t.cardId !== card.id || t.status === "canceled") continue;
    const i = get(t.invoiceMonth ?? t.competenceDate);
    if (t.type === "expense") { if (consumesLimit(t)) i.lim += t.amount; else i.out += t.amount; }
    if (t.type === "refund") i.lim -= t.amount; // estorno libera limite
    if (t.type === "card_payment" && t.status === "paid") i.paid += t.amount;
  }
  let usedRaw = 0, debt = 0, outside = 0;
  for (const i of inv.values()) {
    const freed = Math.max(0, i.paid - i.out);
    usedRaw += Math.max(0, i.lim - freed);
    debt += Math.max(0, i.lim + i.out - i.paid);
    outside += Math.max(0, i.out - i.paid);
  }
  const adjustment = card.limitAdjustment ?? 0;
  const used = Math.max(0, usedRaw + adjustment);
  return { limit: card.limit, used, usedRaw, adjustment, debt, outside, available: card.limit - used, usagePct: card.limit ? (used / card.limit) * 100 : 0 };
}

export const currentInvoiceMonth = (card: Card, today: ISODate) => invoiceMonthFor(today, card.closingDay, card.dueDay);
