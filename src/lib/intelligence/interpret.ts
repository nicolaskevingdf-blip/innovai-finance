import "server-only";
import { createClient } from "../supabase/server";
import { hasFeature } from "../plans";
import { matchCategory, parseEntryText } from "../finance/parser";
import { isISODate, todayISO } from "../finance/dates";
import { toCents } from "../finance/money";
import { claude, consumeQuota, FALLBACK, logAiFailure, MODEL, recordUsage, textOf } from "../ai/claude";
import type { WorkspaceCtx } from "../data/workspace";
import { detectMentions } from "./mentions";
import { cleanDescription } from "./clean";
import { categorize, loadLearning, type Learning } from "./server";
import type { EntryDraft } from "./types";

type Refs = { accounts: { id: string; name: string }[]; cards: { id: string; name: string }[]; contacts: { id: string; name: string; kind: string }[] };

/**
 * Interpreta uma frase (digitada ou falada) e prepara um lançamento PARA REVISÃO.
 * Ordem: interpretação local (grátis) → IA só se faltar algo e houver cota → regras e histórico do ambiente.
 */
export async function interpretText(ctx: WorkspaceCtx, text: string, opts: { learning?: Learning; refs?: Refs } = {}): Promise<EntryDraft> {
  const sb = await createClient();
  const ws = ctx.ws.id;
  const L = opts.learning ?? (await loadLearning(sb, ws));
  const refs: Refs = opts.refs ?? await (async () => {
    const [a, c, k] = await Promise.all([
      sb.from("financial_accounts").select("id,name").eq("workspace_id", ws).eq("archived", false),
      sb.from("credit_cards").select("id,name").eq("workspace_id", ws).eq("archived", false),
      sb.from("contacts").select("id,name,kind").eq("workspace_id", ws).eq("archived", false),
    ]);
    return { accounts: a.data ?? [], cards: c.data ?? [], contacts: k.data ?? [] };
  })();
  const today = todayISO();
  const p = parseEntryText(text, today);
  let type = p.type, amount = p.amount, date = p.date, description = p.description, method = p.paymentMethod, installments = p.installments;
  let engine: EntryDraft["engine"] = "local";
  let aiCategory: string | null = null;
  const kw = matchCategory(p.categoryHint, p.type, L.categories);

  const ai = hasFeature(ctx.sub, "ai") ? claude() : null;
  // só consome cota (e custo) quando a interpretação local não foi suficiente
  if (ai && (p.confidence !== "high" || !kw) && (await consumeQuota())) {
    try {
      const schema = {
        type: "object", additionalProperties: false,
        required: ["type", "amount", "date", "description", "category", "payment_method", "installments"],
        properties: {
          type: { anyOf: [{ type: "string", enum: ["income", "expense"] }, { type: "null" }] },
          amount: { type: ["number", "null"], description: "Valor em reais. null se não informado." },
          date: { type: "string", description: "YYYY-MM-DD" },
          description: { type: "string", description: "Descrição curta (estabelecimento ou o que foi), sem valor, data, conta ou cartão" },
          category: { type: ["string", "null"], description: "Exatamente um nome da lista fornecida, ou null." },
          payment_method: { anyOf: [{ type: "string", enum: ["cash", "pix", "debit", "credit", "boleto", "transfer", "app", "other"] }, { type: "null" }] },
          installments: { type: ["integer", "null"] },
        },
      };
      const t0 = Date.now();
      const msg = await ai.beta.messages.create({
        model: MODEL, max_tokens: 1024, ...FALLBACK,
        output_config: { effort: "low", format: { type: "json_schema", schema } },
        system: "Você extrai dados de um lançamento financeiro descrito em português do Brasil. Não invente valores: se o valor não estiver no texto, use null. A categoria deve ser exatamente um dos nomes listados ou null.",
        messages: [{ role: "user", content: `Hoje é ${today}.\nCategorias de despesa: ${L.categories.filter((c) => c.kind === "expense").map((c) => c.name).join(", ")}\nCategorias de receita: ${L.categories.filter((c) => c.kind === "income").map((c) => c.name).join(", ")}\n\nTexto: """${text}"""` }],
      });
      await recordUsage("interpret", msg, Date.now() - t0);
      if (msg.stop_reason === "end_turn") {
        const j = JSON.parse(textOf(msg));
        const a = typeof j.amount === "number" && j.amount > 0 ? toCents(j.amount) : null;
        type = j.type ?? type; amount = a ?? amount; if (isISODate(j.date)) date = j.date;
        if (typeof j.description === "string" && j.description.trim()) description = j.description.trim().slice(0, 140);
        method = j.payment_method ?? method; if (j.installments && j.installments >= 2) installments = j.installments;
        aiCategory = L.categories.find((c) => c.name === j.category)?.id ?? null;
        engine = "claude";
      }
    } catch (e) { logAiFailure("interpret", e); }
  }

  const m = detectMentions(text, refs, type);
  const cleaned = cleanDescription(description, m.remove, [...refs.cards.filter((c) => c.id === m.cardId).map((c) => c.name), ...refs.accounts.filter((a) => a.id === m.accountId).map((a) => a.name)]);
  const kind = type === "income" ? "income" : "expense";
  const cat = categorize(L, { text: m.contactName ?? cleaned, type: kind, fallbackId: aiCategory ?? kw?.id ?? null, fallbackSource: aiCategory ? "ia" : "palavra-chave" });
  // forma de pagamento citada; senão, a mesma conta/cartão da última vez com este estabelecimento
  let cardId = m.cardId, accountId = m.accountId;
  if (!cardId && !accountId && cat.lastSource && cat.source !== null) { cardId = kind === "expense" ? cat.lastSource.cardId : null; accountId = cardId ? null : cat.lastSource.accountId; }
  if (!cardId && method === "credit" && kind === "expense" && refs.cards.length === 1) cardId = refs.cards[0].id;

  const missing: string[] = [];
  if (!amount) missing.push("amount");
  if (!type) missing.push("type");
  if (method === "credit" && kind === "expense" && !cardId && refs.cards.length > 1) missing.push("card");
  const low: string[] = [];
  if (!cat.categoryId) low.push("category");
  if (method === "credit" && !m.cardId && cardId) low.push("payment");

  return {
    type, amountCents: amount, date, description: cleaned, categoryId: cat.categoryId,
    category: { source: cat.source, reason: cat.reason, confidence: cat.confidence, ruleId: cat.ruleId, historyCount: cat.historyCount },
    accountId, cardId, contactId: m.contactId, paymentMethod: cardId ? "credit" : method, installments, amountMode: p.amountIsInstallment && installments === p.installments ? "parcela" : "total",
    status: date > today ? "pending" : "paid", dueDate: date > today ? date : null, notes: "",
    low, missing, warnings: [], classification: type === "income" ? "income" : "expense",
    ruleText: m.contactName ?? cleaned, ruleCnpj: null, doc: null, duplicates: [], engine,
  };
}
