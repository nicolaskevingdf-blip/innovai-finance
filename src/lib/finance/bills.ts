import { buildInvoices, type InvoiceStatus } from "./cards";
import type { ISODate } from "./dates";
import type { Card, Tx } from "./types";

/** Fatura de cartão resumida (só o total), pelo dia do vencimento. */
export interface CardDue {
  cardId: string;
  cardName: string;
  invoiceMonth: ISODate;
  closingDate: ISODate;
  dueDate: ISODate;
  total: number;
  paid: number;
  remaining: number;
  status: InvoiceStatus;
}

/**
 * Faturas que vencem entre `from` e `to` (inclusive) e, à parte, faturas de vencimento anterior
 * que ainda têm saldo em aberto e já venceram. Só faturas com compras (total > 0).
 */
export function cardInvoicesDue(cards: Card[], txs: Tx[], from: ISODate, to: ISODate, today: ISODate): { inPeriod: CardDue[]; overdue: CardDue[] } {
  const inPeriod: CardDue[] = [], overdue: CardDue[] = [];
  for (const card of cards) {
    for (const inv of buildInvoices(card, txs, today)) {
      if (inv.total <= 0) continue;
      const row: CardDue = { cardId: card.id, cardName: card.name, invoiceMonth: inv.month, closingDate: inv.closingDate, dueDate: inv.dueDate, total: inv.total, paid: Math.min(inv.paid, inv.total), remaining: inv.remaining, status: inv.status };
      if (inv.dueDate >= from && inv.dueDate <= to) inPeriod.push(row);
      else if (inv.dueDate < from && inv.dueDate < today && inv.remaining > 0) overdue.push(row);
    }
  }
  const byDue = (a: CardDue, b: CardDue) => a.dueDate.localeCompare(b.dueDate) || a.cardName.localeCompare(b.cardName);
  return { inPeriod: inPeriod.sort(byDue), overdue: overdue.sort(byDue) };
}

/** Totais do mês: contas (valor cheio; pagas contam como pagas) + faturas (total e o que já foi pago). */
export function billsTotals(bills: { amount: number; status: string }[], cards: CardDue[]) {
  let total = 0, paid = 0;
  for (const b of bills) { total += b.amount; if (b.status === "paid") paid += b.amount; }
  for (const c of cards) { total += c.total; paid += c.paid; }
  return { total, paid, remaining: total - paid };
}

export const INVOICE_STATUS_LABEL: Record<InvoiceStatus, string> = { open: "Aberta", closed: "Fechada", paid: "Paga", partial: "Paga em parte", overdue: "Vencida", future: "Futura" };
