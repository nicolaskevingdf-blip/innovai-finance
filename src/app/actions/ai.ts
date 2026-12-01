"use server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getWorkspace } from "@/lib/data/workspace";
import { loadLedger } from "@/lib/data/ledger";
import { hasFeature } from "@/lib/plans";
import { interpretText } from "@/lib/intelligence/interpret";
import { goalProjection } from "@/lib/finance/planning";
import { toCents } from "@/lib/finance/money";
import { summarize } from "@/lib/finance/ledger";
import { monthEnd, monthStart, todayISO } from "@/lib/finance/dates";
import { answerDeterministic } from "@/lib/ai/intents";
import { buildFinancialContext } from "@/lib/ai/context";
import { claude, consumeQuota, FALLBACK, logAiFailure, MODEL, recordUsage, textOf } from "@/lib/ai/claude";

export interface EntrySuggestion {
  type: "income" | "expense" | null;
  amount: number | null;
  date: string;
  description: string;
  categoryId: string | null;
  categoryName: string | null;
  categorySource: string | null;
  categoryReason: string | null;
  accountId: string | null;
  cardId: string | null;
  contactId: string | null;
  paymentMethod: string | null;
  installments: number | null;
  amountMode: "total" | "parcela";
  confidence: "high" | "medium" | "low";
  engine: "local" | "claude";
  missing: string[];
}

/** Interpreta texto livre e devolve uma SUGESTÃO. Nunca grava nada: o usuário confirma no formulário. */
export async function interpretEntry(wsId: string, text: string): Promise<{ ok: true; suggestion: EntrySuggestion } | { ok: false; error: string }> {
  const input = z.string().trim().min(3).max(300).safeParse(text);
  if (!input.success) return { ok: false, error: "Escreva uma frase curta, como “gastei 85 reais de gasolina hoje”." };
  const ctx = await getWorkspace(wsId);
  const d = await interpretText(ctx, input.data);
  const sb = await createClient();
  const name = d.categoryId ? (await sb.from("categories").select("name").eq("id", d.categoryId).maybeSingle()).data?.name ?? null : null;
  return { ok: true, suggestion: {
    type: d.type === "transfer" ? null : d.type, amount: d.amountCents, date: d.date ?? todayISO(), description: d.description,
    categoryId: d.categoryId, categoryName: name, categorySource: d.category?.source ?? null, categoryReason: d.category?.reason ?? null,
    accountId: d.accountId, cardId: d.cardId, contactId: d.contactId, paymentMethod: d.paymentMethod, installments: d.installments, amountMode: d.amountMode ?? "total",
    confidence: d.missing.length ? "low" : d.category?.source ? "high" : "medium", engine: d.engine === "claude" ? "claude" : "local", missing: d.missing,
  } };
}

export interface ChatTurn { role: "user" | "assistant"; content: string }

/** Assistente financeiro contextual — responde apenas com dados do ambiente ativo. */
export async function askAssistant(wsId: string, question: string, history: ChatTurn[]): Promise<{ answer: string; engine: "local" | "claude" | "none" }> {
  const q = z.string().trim().min(2).max(500).safeParse(question);
  if (!q.success) return { answer: "Escreva sua pergunta em uma frase.", engine: "none" };
  const ctx = await getWorkspace(wsId);
  const L = await loadLedger(wsId);
  const sb = await createClient();
  const [{ data: goals }, { data: contribs }, { data: budgets }] = await Promise.all([
    sb.from("goals").select("id,name,target_amount,target_date").eq("workspace_id", wsId).eq("archived", false),
    sb.from("goal_contributions").select("goal_id,amount,date").eq("workspace_id", wsId),
    sb.from("budgets").select("category_id,amount").eq("workspace_id", wsId).eq("month", monthStart(L.today)),
  ]);
  const goalsP = (goals ?? []).map((g) => {
    const pr = goalProjection({ target: toCents(g.target_amount), contributions: (contribs ?? []).filter((c) => c.goal_id === g.id).map((c) => ({ amount: toCents(c.amount), date: c.date })), targetDate: g.target_date, today: L.today });
    return { name: g.name, target: toCents(g.target_amount), saved: pr.saved, remaining: pr.remaining, targetDate: g.target_date, monthlyNeeded: pr.monthlyNeeded, projectedDate: pr.projectedDate, pct: pr.pct };
  });
  const settings = ctx.ws.settings as { min_cash?: number; withdrawal_limit?: number };
  const kind = ctx.ws.kind === "business" ? "business" : "personal";
  const deterministic = answerDeterministic(q.data, { kind, today: L.today, accounts: L.accounts, categories: L.categories, cards: L.cards, txs: L.txs, balances: L.balances, goals: goalsP, minCash: settings.min_cash ?? null, withdrawalLimit: settings.withdrawal_limit ?? null });

  // Pergunta que o sistema sabe calcular: resposta exata, sem custo e sem gastar a cota da IA.
  if (deterministic) return { answer: deterministic, engine: "local" };

  const ai = hasFeature(ctx.sub, "ai") ? claude() : null;
  if (ai && !(await consumeQuota())) {
    return { answer: "Você atingiu o limite diário de perguntas abertas à IA. Perguntas que o sistema calcula (saldo, gastos por categoria, contas a pagar, fluxo de caixa, metas) continuam disponíveis.", engine: "none" };
  }
  if (!ai) {
    return { answer: "Ainda não sei responder essa pergunta com o motor local. Tente perguntas sobre gastos por categoria, maiores despesas, contas a pagar ou receber, saldo, fluxo de caixa, metas ou comparação com o mês passado.\n\n(Para perguntas abertas, a IA generativa precisa estar configurada pelo administrador da plataforma.)", engine: "none" };
  }
  const spentNow = summarize(L.txs, monthStart(L.today), monthEnd(L.today), { includePending: true }).byCategory;
  const names = new Map(L.categories.map((c) => [c.id, c.name]));
  const fin = buildFinancialContext(kind, L, { goals: goalsP, budgets: (budgets ?? []).map((b) => ({ category: names.get(b.category_id) ?? "?", amount: toCents(b.amount), spent: spentNow.get(b.category_id) ?? 0 })), minCash: settings.min_cash ?? null, withdrawalLimit: settings.withdrawal_limit ?? null });
  const system = `Você é a Inteligência Innovai, analista financeira do ambiente ${kind === "personal" ? "pessoal" : "empresarial"} do usuário. Responda em português do Brasil, de forma clara, curta e prática.
Regras obrigatórias:
- Use SOMENTE os números do bloco <dados_financeiros>. Nunca invente valores, lançamentos ou taxas.
- Se os dados não forem suficientes, diga exatamente o que falta.
- Diferencie valores registrados de estimativas; projeções consideram apenas lançamentos cadastrados.
- Ao recomendar, explique as premissas. Não dê recomendações de investimento específicas (ativos, corretoras).
- "Resultado estimado" não é lucro contábil oficial.
- Valores em reais no formato R$ 1.234,56.`;
  const messages = [
    ...history.slice(-6).map((h) => ({ role: h.role, content: h.content.slice(0, 2000) })),
    { role: "user" as const, content: `<dados_financeiros>\n${JSON.stringify(fin)}\n</dados_financeiros>\n\nPergunta: ${q.data}` },
  ];
  try {
    const t0 = Date.now();
    const msg = await ai.beta.messages.create({ model: MODEL, max_tokens: 2000, ...FALLBACK, output_config: { effort: "medium" }, system, messages });
    await recordUsage("assistant", msg, Date.now() - t0);
    if (msg.stop_reason === "refusal") return { answer: "Não consegui responder essa pergunta. Tente reformular.", engine: "none" };
    const text = textOf(msg);
    // resposta cortada no limite de tamanho: avisa em vez de exibir um texto incompleto como definitivo
    if (msg.stop_reason === "max_tokens") return { answer: (text ? text + "\n\n" : "") + "(Resposta interrompida por tamanho. Faça uma pergunta mais específica.)", engine: "claude" };
    return text ? { answer: text, engine: "claude" } : { answer: "Não consegui responder. Tente reformular a pergunta.", engine: "none" };
  } catch (e) {
    logAiFailure("assistant", e);
    return { answer: "O serviço de IA está indisponível no momento. Tente novamente em instantes. Perguntas que o sistema calcula continuam funcionando.", engine: "none" };
  }
}
