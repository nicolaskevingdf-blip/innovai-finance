import "server-only";
import { createClient } from "../supabase/server";
import { toCents } from "../finance/money";
import { addDays } from "../finance/dates";
import { suggestCategory, type CategoryRule, type HistoryTx } from "./categorize";
import type { Duplicate, StatementDraft } from "./types";
import { reconcile, type LedgerTx } from "./statement";
import type { WorkspaceCtx } from "../data/workspace";

type SB = Awaited<ReturnType<typeof createClient>>;

/** Regras ativas e histórico recente do PRÓPRIO ambiente (nunca de outros ambientes ou clientes). */
export async function loadLearning(sb: SB, ws: string) {
  const [r, h, c] = await Promise.all([
    sb.from("category_rules").select("id, match_field, pattern, tx_type, category_id, active").eq("workspace_id", ws).eq("active", true),
    sb.from("transactions").select("description, type, category_id, account_id, card_id, date").eq("workspace_id", ws).in("type", ["income", "expense"]).neq("status", "canceled")
      .not("category_id", "is", null).order("date", { ascending: false }).limit(800),
    sb.from("categories").select("id, name, kind").eq("workspace_id", ws).eq("archived", false),
  ]);
  return { rules: (r.data ?? []) as CategoryRule[], history: (h.data ?? []) as HistoryTx[], categories: (c.data ?? []) as { id: string; name: string; kind: "income" | "expense" }[] };
}
export type Learning = Awaited<ReturnType<typeof loadLearning>>;

export function categorize(L: Learning, input: { text: string | null; cnpj?: string | null; type: "income" | "expense"; fallbackId?: string | null; fallbackSource?: "ia" | "palavra-chave"; fallbackReason?: string | null }) {
  return suggestCategory({
    text: input.text, cnpj: input.cnpj, type: input.type, rules: L.rules, history: L.history, categories: L.categories,
    fallback: input.fallbackId ? { categoryId: input.fallbackId, source: input.fallbackSource ?? "ia", reason: input.fallbackReason } : null,
  });
}

/** Nomes do titular (perfil e ambiente) — usados só localmente para saber se um Pix foi recebido ou enviado. */
export async function ownerNames(sb: SB, ctx: WorkspaceCtx): Promise<string[]> {
  const { data } = await sb.from("profiles").select("full_name").eq("id", ctx.userId).maybeSingle();
  return [data?.full_name, ctx.ws.kind === "business" ? ctx.ws.name : null, ctx.ws.trade_name].filter((x): x is string => !!x && x.trim().length > 2);
}

/**
 * Procura movimentações parecidas. Não bloqueia nada: só avisa.
 *  - mesmo arquivo (hash) ou mesma chave de acesso já enviados;
 *  - mesma nota (CNPJ + número) em outro item da caixa de entrada;
 *  - mesmo valor em até 3 dias (com o lançamento, para “anexar a este”).
 */
export async function findDuplicates(sb: SB, ws: string, q: { hashes?: string[]; accessKey?: string | null; cnpj?: string | null; number?: string | null; amountCents?: number | null; date?: string | null; excludeItem?: string | null; type?: string | null }): Promise<Duplicate[]> {
  const out: Duplicate[] = [];
  const ors = [...(q.hashes?.length ? [`content_hash.in.(${q.hashes.join(",")})`] : []), ...(q.accessKey ? [`fiscal_key.eq.${q.accessKey}`] : [])];
  if (ors.length) {
    let s = sb.from("attachments").select("created_at, content_hash, fiscal_key, transaction_id, inbox_item_id, transactions(description)").eq("workspace_id", ws).or(ors.join(","));
    if (q.excludeItem) s = s.or(`inbox_item_id.is.null,inbox_item_id.neq.${q.excludeItem}`);
    const { data } = await s.limit(4);
    for (const p of data ?? []) {
      const desc = (p.transactions as unknown as { description: string } | null)?.description ?? null;
      out.push({ kind: q.accessKey && p.fiscal_key === q.accessKey ? "chave" : "arquivo", when: p.created_at, description: desc, txId: p.transaction_id });
    }
  }
  if (q.cnpj && q.number) {
    let s = sb.from("inbox_items").select("id, received_at, title, transaction_id, status").eq("workspace_id", ws)
      .eq("suggestion->doc->>cnpj", q.cnpj).eq("suggestion->doc->>number", q.number).neq("status", "discarded");
    if (q.excludeItem) s = s.neq("id", q.excludeItem);
    const { data } = await s.limit(2);
    for (const i of data ?? []) if (!out.some((d) => d.kind === "chave")) out.push({ kind: "nota", when: i.received_at, description: i.title, txId: i.transaction_id });
  }
  if (q.amountCents && q.date) {
    let s = sb.from("transactions").select("id, date, description, created_at, amount, type").eq("workspace_id", ws).eq("amount", (q.amountCents / 100).toFixed(2))
      .gte("date", addDays(q.date, -3)).lte("date", addDays(q.date, 3)).neq("status", "canceled");
    if (q.type === "income" || q.type === "expense") s = s.eq("type", q.type);
    const { data } = await s.order("date").limit(3);
    for (const t of data ?? []) out.push({ kind: "valor", when: t.created_at, description: t.description, txId: t.id, amountCents: toCents(t.amount), date: t.date });
  }
  // mesmo lançamento citado por mais de um critério aparece uma vez só
  const seen = new Set<string>();
  return out.filter((d) => { const k = `${d.kind === "valor" ? "v" : "f"}:${d.txId ?? d.when}`; if (seen.has(k)) return false; seen.add(k); return true; });
}

/** Lançamentos da conta no período do extrato (e contas pendentes sem conta definida) para conciliar. */
export async function loadReconciliation(wsId: string, draft: StatementDraft, sbIn?: SB) {
  const sb = sbIn ?? (await createClient());
  const from = addDays(draft.period?.from ?? draft.lines[0].date, -10), to = addDays(draft.period?.to ?? draft.lines[0].date, 10);
  const ids = draft.lines.map((l) => l.id);
  const [a, b, c] = await Promise.all([
    sb.from("transactions").select("id, type, status, amount, date, description, account_id, to_account_id, external_id").eq("workspace_id", wsId)
      .or(`account_id.eq.${draft.accountId},to_account_id.eq.${draft.accountId}`).gte("date", from).lte("date", to).limit(3000),
    sb.from("transactions").select("id, type, status, amount, date, description, account_id, to_account_id, external_id").eq("workspace_id", wsId)
      .eq("status", "pending").is("account_id", null).is("card_id", null).gte("date", from).lte("date", to).limit(1000),
    sb.from("transactions").select("id, type, status, amount, date, description, account_id, to_account_id, external_id").eq("workspace_id", wsId).in("external_id", ids.slice(0, 1500)),
  ]);
  const map = new Map<string, LedgerTx>();
  for (const t of [...(a.data ?? []), ...(b.data ?? []), ...(c.data ?? [])]) map.set(t.id, { ...t, amount: toCents(t.amount) } as LedgerTx);
  return reconcile(draft.lines, [...map.values()], draft.accountId);
}

