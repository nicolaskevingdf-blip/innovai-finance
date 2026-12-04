"use server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { monthStart } from "@/lib/finance/dates";
import { check, db, fail, formObject, isoDate, money, optText, optUuid, positiveMoney, refresh, type ActionState } from "./_util";

export async function saveCard(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const f = z.object({ ws: z.string().uuid(), id: optUuid, name: z.string().trim().min(1, "Informe o nome").max(60), bank: optText(60), limit_amount: money, closing_day: z.coerce.number().int().min(1, "Dia entre 1 e 29").max(29, "Dia entre 1 e 29"), due_day: z.coerce.number().int().min(1, "Dia entre 1 e 28").max(28, "Dia entre 1 e 28") }).parse(formObject(fd));
    const sb = await createClient();
    const row = { name: f.name, bank: f.bank, limit_amount: db(f.limit_amount), closing_day: f.closing_day, due_day: f.due_day };
    if (f.id) {
      const prev = check(await sb.from("credit_cards").select("closing_day, due_day").eq("id", f.id).eq("workspace_id", f.ws).single());
      check(await sb.from("credit_cards").update(row).eq("id", f.id).eq("workspace_id", f.ws).select("id").single());
      // faturas têm o nome do mês do vencimento: se o vencimento passou a cair em outro mês, ajusta os rótulos
      const off = (c: { closing_day: number; due_day: number }) => (c.due_day <= c.closing_day ? 1 : 0);
      const delta = off({ closing_day: f.closing_day, due_day: f.due_day }) - off(prev);
      if (delta) { const { error } = await sb.rpc("shift_card_invoices", { p_card: f.id, p_months: delta }); if (error) throw new Error("Cartão salvo, mas não foi possível reorganizar as faturas."); }
    }
    else check(await sb.from("credit_cards").insert({ ...row, workspace_id: f.ws }));
    refresh(f.ws);
    return { ok: true, message: "Cartão salvo." };
  } catch (e) { return fail(e); }
}

/** Pagamento de fatura: sai da conta, abate o cartão. Não é despesa (as compras já foram contabilizadas). */
export async function payInvoice(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const f = z.object({ ws: z.string().uuid(), card_id: z.string().uuid(), invoice_month: isoDate, amount: positiveMoney, account_id: z.string().uuid("Escolha a conta"), date: isoDate }).parse(formObject(fd));
    if (f.invoice_month !== monthStart(f.invoice_month)) return { error: "Fatura inválida." };
    const sb = await createClient();
    const { data: card } = await sb.from("credit_cards").select("name").eq("id", f.card_id).single();
    check(await sb.from("transactions").insert({ workspace_id: f.ws, type: "card_payment", status: "paid", amount: db(f.amount), description: `Pagamento fatura ${card?.name ?? ""}`.trim(), account_id: f.account_id, card_id: f.card_id, invoice_month: f.invoice_month, date: f.date, competence_date: f.date, paid_at: f.date, created_by: (await sb.auth.getUser()).data.user!.id }));
    refresh(f.ws);
    return { ok: true, message: "Pagamento da fatura registrado." };
  } catch (e) { return fail(e); }
}

/**
 * Calibra o limite com o que o banco mostra: guarda a diferença como ajuste manual.
 * "reset" remove o ajuste. Nada nos lançamentos é alterado.
 */
export async function adjustCardLimit(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const f = z.object({ ws: z.string().uuid(), card_id: z.string().uuid(), mode: z.enum(["set", "reset"]), available: money.optional(), computed_available: z.coerce.number().int(), current_adjustment: z.coerce.number().int() }).parse(formObject(fd));
    const sb = await createClient();
    let adj = 0;
    if (f.mode === "set") {
      if (f.available === undefined) return { error: "Informe o disponível que aparece no app do banco." };
      // disponível sem ajuste = computed_available + current_adjustment
      adj = f.computed_available + f.current_adjustment - f.available;
    }
    check(await sb.from("credit_cards").update({ limit_adjustment: db(adj) }).eq("id", f.card_id).eq("workspace_id", f.ws).select("id").single());
    refresh(f.ws);
    return { ok: true, message: f.mode === "reset" ? "Ajuste removido. O limite volta a ser calculado só pelos lançamentos." : "Limite ajustado. O disponível agora bate com o banco." };
  } catch (e) { return fail(e); }
}
