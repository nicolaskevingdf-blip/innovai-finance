import { describe, expect, it } from "vitest";
import { billsTotals, cardInvoicesDue } from "../bills";
import type { Card, Tx } from "../types";

const card: Card = { id: "c1", name: "Visa", bank: null, limit: 1_000_000, closingDay: 29, dueDay: 10 };
const base: Tx = { id: "", type: "expense", status: "paid", amount: 0, description: "", categoryId: null, accountId: null, toAccountId: null, cardId: "c1", invoiceMonth: null, contactId: null, date: "2026-11-01", competenceDate: "2026-11-01", dueDate: null, paidAt: null, paymentMethod: "credit", installmentGroup: null, installmentNumber: null, installmentTotal: null, parentId: null, tags: [] };
const tx = (o: Partial<Tx>): Tx => ({ ...base, ...o });

describe("contas do mês", () => {
  const txs = [
    tx({ id: "a", amount: 10000, invoiceMonth: "2026-11-01" }), // vence 10/11, não paga
    tx({ id: "b", amount: 20000, invoiceMonth: "2026-12-01" }), // vence 10/12
    tx({ id: "c", amount: 5000, invoiceMonth: "2026-12-01" }),
    tx({ id: "p", type: "card_payment", amount: 10000, invoiceMonth: "2026-12-01", accountId: "x" }),
    tx({ id: "d", amount: 7000, invoiceMonth: "2027-01-01" }), // vence 10/01
  ];
  it("resume cada fatura pelo dia do vencimento, só com o total", () => {
    const r = cardInvoicesDue([card], txs, "2026-12-01", "2026-12-31", "2026-12-05");
    expect(r.inPeriod).toHaveLength(1);
    expect(r.inPeriod[0]).toMatchObject({ dueDate: "2026-12-10", total: 25000, paid: 10000, remaining: 15000, invoiceMonth: "2026-12-01" });
  });
  it("faturas anteriores com saldo vencido aparecem como atrasadas", () => {
    const r = cardInvoicesDue([card], txs, "2026-12-01", "2026-12-31", "2026-12-05");
    expect(r.overdue.map((c) => c.dueDate)).toEqual(["2026-11-10"]);
  });
  it("mês futuro não traz atrasadas que ainda não venceram", () => {
    const r = cardInvoicesDue([card], txs, "2027-01-01", "2027-01-31", "2026-12-05");
    expect(r.inPeriod.map((c) => c.total)).toEqual([7000]);
    expect(r.overdue.map((c) => c.dueDate)).toEqual(["2026-11-10", "2026-12-10"].filter((d) => d < "2026-12-05"));
  });
  it("totais somam contas e faturas", () => {
    const r = cardInvoicesDue([card], txs, "2026-12-01", "2026-12-31", "2026-12-05");
    const t = billsTotals([{ amount: 30000, status: "pending" }, { amount: 12000, status: "paid" }], r.inPeriod);
    expect(t).toEqual({ total: 67000, paid: 22000, remaining: 45000 });
  });
});
