"use server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { addMonths, addDays } from "@/lib/finance/dates";
import { installmentAmounts, invoiceMonthFor, NO_LIMIT_TAG, planCardPurchase } from "@/lib/finance/cards";
import { planSettlement } from "@/lib/finance/obligations";
import { toCents } from "@/lib/finance/money";
import { cleanCnpj, merchantKey, ruleMatches, ruleOffer, type CategoryRule } from "@/lib/intelligence/categorize";
import { formatCnpj } from "@/lib/fiscal";
import { check, db, fail, formObject, isoDate, optText, optUuid, positiveMoney, refresh, PM, type ActionState } from "./_util";

const TxForm = z.object({
  ws: z.string().uuid(),
  type: z.enum(["income", "expense", "transfer"]),
  amount: positiveMoney,
  description: z.string().trim().min(1, "Informe uma descrição").max(140),
  date: isoDate,
  status: z.enum(["paid", "pending"]).default("paid"),
  due_date: isoDate.optional().or(z.literal("").transform(() => undefined)),
  category_id: optUuid,
  account_id: optUuid,
  to_account_id: optUuid,
  card_id: optUuid,
  contact_id: optUuid,
  payment_method: PM,
  installments: z.coerce.number().int().min(1).max(72).default(1),
  // o valor digitado é o total da compra ou o valor de cada parcela
  amount_mode: z.enum(["total", "parcela"]).default("total"),
  outside_limit: z.literal("1").optional(),
  recurrence: z.enum(["", "weekly", "monthly", "yearly"]).default(""),
  recurrence_count: z.coerce.number().int().min(2).max(60).default(12),
  notes: optText(1000),
  tags: z.string().max(300).optional(),
  source: z.enum(["manual", "ai_text", "voice", "document"]).default("manual"),
  // documentos lidos antes (foto/PDF da nota), guardados sem lançamento até a confirmação
  attachment_ids: z.string().max(200).optional().transform((s) => (s ?? "").split(",").map((x) => x.trim()).filter(Boolean))
    .pipe(z.array(z.string().uuid()).max(4)),
  // Caixa de entrada / aprendizado: o que foi sugerido, para confirmar o item e oferecer uma regra
  inbox_id: optUuid,
  suggested_category_id: optUuid,
  suggested_source: z.enum(["", "regra", "historico", "ia", "palavra-chave"]).default(""),
  suggested_rule_id: optUuid,
  history_count: z.coerce.number().int().min(0).max(10000).default(0),
  rule_text: z.string().max(140).optional(),
  rule_cnpj: z.string().max(20).optional(),
  low_desc: z.enum(["", "1"]).default(""),
});

export interface RuleOfferData { field: "merchant" | "cnpj" | "contains"; pattern: string; label: string; categoryId: string; categoryName: string; type: "income" | "expense"; reason: "correcao" | "padrao" }


export async function createTransaction(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const f = TxForm.parse(formObject(fd));
    const sb = await createClient();
    const { data: u } = await sb.auth.getUser();
    const tags = (f.tags ?? "").split(",").map((t) => t.trim().toLowerCase()).filter(Boolean).slice(0, 10);
    if (f.outside_limit && f.card_id && f.type === "expense" && !tags.includes(NO_LIMIT_TAG)) tags.push(NO_LIMIT_TAG);
    const base = { workspace_id: f.ws, description: f.description, category_id: f.category_id ?? null, contact_id: f.contact_id ?? null, payment_method: f.payment_method ?? null, notes: f.notes, tags, source: f.source, created_by: u.user!.id };
    const rows: Record<string, unknown>[] = [];

    if (f.type === "transfer") {
      if (!f.account_id || !f.to_account_id) return { error: "Escolha a conta de origem e a de destino." };
      if (f.account_id === f.to_account_id) return { error: "Origem e destino devem ser contas diferentes." };
      rows.push({ ...base, type: "transfer", status: "paid", amount: db(f.amount), account_id: f.account_id, to_account_id: f.to_account_id, date: f.date, competence_date: f.date, paid_at: f.date, category_id: null });
    } else if (f.type === "expense" && f.card_id) {
      // Compra no cartão: gera as parcelas nas faturas correspondentes
      const { data: card } = await sb.from("credit_cards").select("closing_day, due_day").eq("id", f.card_id).eq("workspace_id", f.ws).single();
      if (!card) return { error: "Cartão não encontrado." };
      const plan = planCardPurchase({ purchaseDate: f.date, totalCents: installmentAmounts(f.amount, f.installments, f.amount_mode).total, installments: f.installments, closingDay: card.closing_day, dueDay: card.due_day });
      const group = plan.length > 1 ? crypto.randomUUID() : null;
      for (const p of plan)
        rows.push({ ...base, type: "expense", status: "paid", amount: db(p.amount), card_id: f.card_id, account_id: null, invoice_month: p.invoiceMonth, date: p.date, competence_date: p.invoiceMonth, payment_method: "credit",
          description: plan.length > 1 ? `${f.description} (${p.number}/${p.total})` : f.description,
          installment_group: group, installment_number: group ? p.number : null, installment_total: group ? p.total : null });
    } else {
      if (f.status === "paid" && !f.account_id) return { error: "Escolha a conta para um lançamento já pago/recebido." };
      const occurrences = f.recurrence ? f.recurrence_count : f.installments;
      const step = (d: string, i: number) => f.recurrence === "weekly" ? addDays(d, 7 * i) : f.recurrence === "yearly" ? addMonths(d, 12 * i) : addMonths(d, i);
      let recurrenceId: string | null = null;
      if (f.recurrence) {
        const r = check(await sb.from("recurrences").insert({ workspace_id: f.ws, frequency: f.recurrence, start_date: f.date, generated_until: step(f.date, occurrences - 1) }).select("id").single());
        recurrenceId = r.id;
      }
      const amounts = f.recurrence ? Array(occurrences).fill(f.amount) : installmentAmounts(f.amount, occurrences, f.amount_mode).parcels;
      const group = !f.recurrence && occurrences > 1 ? crypto.randomUUID() : null;
      const due0 = f.due_date ?? f.date;
      for (let i = 0; i < occurrences; i++) {
        const date = step(f.date, i), due = step(due0, i);
        // Apenas a primeira ocorrência herda o status "pago"; as futuras ficam pendentes
        const status = i === 0 ? f.status : "pending";
        rows.push({ ...base, type: f.type, status, amount: db(amounts[i]), account_id: f.account_id ?? null, date, competence_date: date, due_date: status === "pending" ? due : null, paid_at: status === "paid" ? date : null,
          description: group ? `${f.description} (${i + 1}/${occurrences})` : f.description, installment_group: group, installment_number: group ? i + 1 : null, installment_total: group ? occurrences : null,
          recurrence_id: recurrenceId, source: recurrenceId && i > 0 ? "recurrence" : f.source });
      }
    }
    const created = check(await sb.from("transactions").insert(rows).select("id"));
    let linkWarn = false;
    if (f.inbox_id && created?.[0]?.id) {
      // confirma o item da caixa de entrada e vincula seus documentos ao primeiro lançamento
      const { error } = await sb.rpc("confirm_inbox_item", { p_item: f.inbox_id, p_tx: created[0].id, p_count: rows.length });
      if (error) linkWarn = true;
    }
    if (f.attachment_ids.length && created?.[0]?.id) {
      // vincula os documentos lidos ao primeiro lançamento (só anexos ainda soltos, do próprio usuário, deste ambiente)
      const { error: linkErr } = await sb.rpc("attach_documents", { p_tx: created[0].id, p_ids: f.attachment_ids });
      if (linkErr) linkWarn = true;
    }
    const ruleOffer = f.type !== "transfer" ? await offerFor(sb, f) : null;
    if (f.suggested_rule_id && f.suggested_source === "regra" && f.category_id === f.suggested_category_id) await sb.rpc("touch_category_rule", { p_rule: f.suggested_rule_id });
    refresh(f.ws);
    const withDoc = f.attachment_ids.length || (f.inbox_id && f.source === "document");
    if (linkWarn) return { ok: true, message: "Lançamento registrado, mas não foi possível vincular o documento. Anexe-o pelos detalhes do lançamento.", data: { ruleOffer } };
    return { ok: true, message: rows.length > 1 ? `${rows.length} lançamentos registrados.` : withDoc ? "Lançamento registrado com o documento anexado." : "Lançamento registrado.", data: { ruleOffer } };
  } catch (e) { return fail(e); }
}

/** Oferece “manter essa preferência” quando o usuário corrigiu a sugestão ou repetiu um padrão. Nunca cria a regra sozinho. */
async function offerFor(sb: Awaited<ReturnType<typeof createClient>>, f: z.infer<typeof TxForm>): Promise<RuleOfferData | null> {
  if (!f.category_id || !f.suggested_source || !(f.rule_text || f.rule_cnpj)) return null;
  const { data: canWrite } = await sb.rpc("can_write", { ws: f.ws });
  if (!canWrite) return null;
  const kind = f.type === "income" ? "income" : "expense";
  const { data: rules } = await sb.from("category_rules").select("id, match_field, pattern, tx_type, category_id, active").eq("workspace_id", f.ws).eq("active", true).eq("tx_type", kind);
  const key = merchantKey(f.rule_text), cnpj = cleanCnpj(f.rule_cnpj);
  const has = (rules ?? []).some((r) => ruleMatches(r as CategoryRule, { key, cnpj }));
  const o = ruleOffer({ text: f.rule_text ?? null, cnpj: f.rule_cnpj, chosenCategoryId: f.category_id, suggestedCategoryId: f.suggested_category_id ?? null, suggestedSource: f.suggested_source, historyCount: f.history_count, lowConfidence: f.low_desc === "1", hasMatchingRule: has });
  if (!o) return null;
  const { data: c } = await sb.from("categories").select("name").eq("id", f.category_id).eq("workspace_id", f.ws).maybeSingle();
  if (!c) return null;
  return { ...o, label: (f.rule_text || formatCnpj(cnpj)).slice(0, 80), categoryId: f.category_id, categoryName: c.name, type: kind };
}

const monthsBetween = (a: string, b: string) => (Number(b.slice(0, 4)) - Number(a.slice(0, 4))) * 12 + Number(b.slice(5, 7)) - Number(a.slice(5, 7));

export async function updateTransaction(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const f = z.object({ ws: z.string().uuid(), id: z.string().uuid(), description: z.string().trim().min(1).max(140), amount: positiveMoney, date: isoDate, due_date: isoDate.optional().or(z.literal("").transform(() => undefined)), category_id: optUuid, account_id: optUuid, contact_id: optUuid, payment_method: PM, notes: optText(1000), tags: z.string().max(300).optional(),
      invoice_month: z.string().regex(/^\d{4}-\d{2}-01$/).optional().or(z.literal("").transform(() => undefined)), shift_following: z.literal("1").optional(), limit_flag: z.enum(["0", "1"]).optional(), outside_limit: z.literal("1").optional() }).parse(formObject(fd));
    const sb = await createClient();
    const cur = check(await sb.from("transactions").select("type, card_id, status, invoice_month, installment_group, installment_number, tags").eq("id", f.id).eq("workspace_id", f.ws).single());
    const patch: Record<string, unknown> = { description: f.description, amount: db(f.amount), category_id: f.category_id ?? null, notes: f.notes, tags: (f.tags ?? "").split(",").map((t) => t.trim().toLowerCase()).filter(Boolean) };
    // Só altera campos presentes no formulário (evita apagar dados que a tela não exibe)
    if (fd.has("contact_id")) patch.contact_id = f.contact_id ?? null;
    if (fd.has("payment_method")) patch.payment_method = f.payment_method ?? null;
    if (!cur.card_id) {
      patch.date = f.date; patch.competence_date = f.date;
      if (cur.status === "pending") patch.due_date = f.due_date ?? f.date;
      if (cur.status === "paid") patch.paid_at = f.date;
      if (cur.type !== "transfer" && f.account_id) patch.account_id = f.account_id;
    }
    // Compra no cartão: escolher a fatura em que entra (a data da compra não muda)
    let moved = 0;
    const delta = cur.card_id && f.invoice_month && cur.invoice_month ? monthsBetween(cur.invoice_month, f.invoice_month) : 0;
    if (delta) { patch.invoice_month = f.invoice_month; patch.competence_date = f.invoice_month; }
    check(await sb.from("transactions").update(patch).eq("id", f.id).eq("workspace_id", f.ws).select("id").single());
    // Compra no cartão que não consome o limite: marca/desmarca a compra inteira (todas as parcelas)
    if (cur.card_id && f.limit_flag === "1" && !!f.outside_limit !== ((cur.tags as string[] | null) ?? []).includes(NO_LIMIT_TAG)) {
      const ids = cur.installment_group
        ? ((await sb.from("transactions").select("id, tags").eq("workspace_id", f.ws).eq("installment_group", cur.installment_group)).data ?? [])
        : [{ id: f.id, tags: patch.tags as string[] }];
      for (const t of ids) {
        const base = (t.id === f.id ? (patch.tags as string[]) : (t.tags as string[] | null) ?? []).filter((x) => x !== NO_LIMIT_TAG);
        const tags = f.outside_limit ? [...base, NO_LIMIT_TAG] : base;
        if (t.id === f.id) { patch.tags = tags; continue; }
        await sb.from("transactions").update({ tags }).eq("id", t.id).eq("workspace_id", f.ws);
      }
      check(await sb.from("transactions").update({ tags: patch.tags }).eq("id", f.id).eq("workspace_id", f.ws).select("id").single());
    }
    if (delta && f.shift_following && cur.installment_group) {
      const { data: next } = await sb.from("transactions").select("id, invoice_month").eq("workspace_id", f.ws).eq("installment_group", cur.installment_group).gt("installment_number", cur.installment_number ?? 0);
      for (const t of next ?? []) {
        if (!t.invoice_month) continue;
        const inv = addMonths(t.invoice_month, delta);
        const { error } = await sb.from("transactions").update({ invoice_month: inv, competence_date: inv }).eq("id", t.id).eq("workspace_id", f.ws);
        if (!error) moved++;
      }
    }
    refresh(f.ws);
    if (delta) return { ok: true, message: `Lançamento atualizado. Fatura alterada para ${f.invoice_month!.slice(5, 7)}/${f.invoice_month!.slice(0, 4)}${moved ? ` (e mais ${moved} parcela${moved > 1 ? "s" : ""})` : ""}.` };
    return { ok: true, message: "Lançamento atualizado." };
  } catch (e) { return fail(e); }
}

/**
 * Exclui um lançamento (ou o grupo de parcelas / as próximas ocorrências).
 * Também remove os estornos vinculados e os documentos anexados no armazenamento.
 */
export async function deleteTransaction(fd: FormData) {
  const f = z.object({ ws: z.string().uuid(), id: z.string().uuid(), scope: z.enum(["one", "group", "future"]).default("one") }).parse(formObject(fd));
  const sb = await createClient();
  const { data: t } = await sb.from("transactions").select("installment_group, recurrence_id, date").eq("id", f.id).eq("workspace_id", f.ws).single();
  if (!t) return;
  let sel = sb.from("transactions").select("id").eq("workspace_id", f.ws);
  if (f.scope === "group" && t.installment_group) sel = sel.eq("installment_group", t.installment_group);
  else if (f.scope === "future" && t.recurrence_id) sel = sel.eq("recurrence_id", t.recurrence_id).gte("date", t.date).eq("status", "pending");
  else sel = sel.eq("id", f.id);
  const ids = ((await sel).data ?? []).map((r) => r.id as string);
  if (!ids.length) return;
  const refunds = ((await sb.from("transactions").select("id").eq("workspace_id", f.ws).eq("type", "refund").in("parent_id", ids)).data ?? []).map((r) => r.id as string);
  const all = [...ids, ...refunds];
  const { data: files } = await sb.from("attachments").select("path").eq("workspace_id", f.ws).in("transaction_id", all);
  const { error } = await sb.from("transactions").delete().eq("workspace_id", f.ws).in("id", all);
  if (error) throw new Error("Não foi possível excluir: verifique suas permissões.");
  if (files?.length) await sb.storage.from("documents").remove(files.map((x) => x.path));
  refresh(f.ws);
}

/**
 * Estorno de uma despesa (em conta ou no cartão). Valida no servidor que o total
 * estornado não ultrapassa o valor original. No cartão, o crédito entra na fatura aberta.
 */
export async function createRefund(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const f = z.object({ ws: z.string().uuid(), id: z.string().uuid(), amount: positiveMoney, date: isoDate }).parse(formObject(fd));
    const sb = await createClient();
    const t = check(await sb.from("transactions").select("*").eq("id", f.id).eq("workspace_id", f.ws).single());
    if (t.type !== "expense" || t.status !== "paid") return { error: "Só é possível estornar despesas já pagas ou compras no cartão." };
    const { data: prev } = await sb.from("transactions").select("amount").eq("workspace_id", f.ws).eq("type", "refund").eq("parent_id", t.id).neq("status", "canceled");
    const already = (prev ?? []).reduce((s, r) => s + toCents(r.amount), 0);
    const available = toCents(t.amount) - already;
    if (f.amount > available) return { error: `O estorno não pode ultrapassar ${(available / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })} (valor ainda não estornado).` };
    const row: Record<string, unknown> = { workspace_id: f.ws, type: "refund", status: "paid", amount: db(f.amount), description: `Estorno: ${t.description}`.slice(0, 140), category_id: t.category_id, contact_id: t.contact_id, parent_id: t.id, date: f.date, tags: t.tags, created_by: (await sb.auth.getUser()).data.user!.id };
    if (t.card_id) {
      const card = check(await sb.from("credit_cards").select("closing_day, due_day").eq("id", t.card_id).single());
      const inv = invoiceMonthFor(f.date, card.closing_day, card.due_day);
      Object.assign(row, { card_id: t.card_id, account_id: null, invoice_month: inv, competence_date: inv, payment_method: "credit" });
    } else {
      Object.assign(row, { account_id: t.account_id, competence_date: f.date, paid_at: f.date, payment_method: t.payment_method });
    }
    check(await sb.from("transactions").insert(row));
    refresh(f.ws);
    return { ok: true, message: t.card_id ? "Estorno registrado como crédito na fatura." : "Estorno registrado. O valor voltou para a conta." };
  } catch (e) { return fail(e); }
}

/** Baixa total ou parcial de uma conta pendente. Parcial: divide o lançamento preservando histórico. */
export async function settleTransaction(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const f = z.object({ ws: z.string().uuid(), id: z.string().uuid(), amount: positiveMoney, date: isoDate, account_id: z.string().uuid("Escolha a conta"), payment_method: PM }).parse(formObject(fd));
    const sb = await createClient();
    const t = check(await sb.from("transactions").select("*").eq("id", f.id).eq("workspace_id", f.ws).single());
    if (t.status !== "pending") return { error: "Este lançamento não está pendente." };
    if (t.card_id) return { error: "Compras no cartão são quitadas pelo pagamento da fatura." };
    const s = planSettlement(toCents(t.amount), f.amount);
    if (s.isPartial) {
      check(await sb.from("transactions").insert({ workspace_id: f.ws, type: t.type, status: "paid", amount: db(s.paid), description: `${t.description} (pagamento parcial)`.slice(0, 140), category_id: t.category_id, account_id: f.account_id, contact_id: t.contact_id, date: f.date, competence_date: t.competence_date, paid_at: f.date, payment_method: f.payment_method ?? t.payment_method, parent_id: t.parent_id ?? t.id, tags: t.tags, created_by: (await sb.auth.getUser()).data.user!.id }));
      const tags = Array.from(new Set([...(t.tags ?? []), "parcial"]));
      check(await sb.from("transactions").update({ amount: db(s.remaining), tags }).eq("id", t.id).select("id").single());
    } else {
      check(await sb.from("transactions").update({ status: "paid", paid_at: f.date, account_id: f.account_id, payment_method: f.payment_method ?? t.payment_method }).eq("id", t.id).select("id").single());
    }
    refresh(f.ws);
    return { ok: true, message: s.isPartial ? "Pagamento parcial registrado. O saldo restante continua em aberto." : t.type === "income" ? "Recebimento registrado." : "Pagamento registrado." };
  } catch (e) { return fail(e); }
}

export async function cancelTransaction(fd: FormData) {
  const f = z.object({ ws: z.string().uuid(), id: z.string().uuid() }).parse(formObject(fd));
  const sb = await createClient();
  await sb.from("transactions").update({ status: "canceled" }).eq("id", f.id).eq("workspace_id", f.ws).eq("status", "pending");
  refresh(f.ws);
}
