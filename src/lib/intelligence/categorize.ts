/**
 * Categorização que aprende — funções puras e determinísticas.
 *
 * Ordem de decisão (a primeira que responder vence):
 *   1. Regra personalizada do ambiente (criada ou aceita pelo usuário).
 *   2. Histórico do próprio ambiente (lançamentos já confirmados com o mesmo estabelecimento).
 *   3. Sugestão de fallback (IA ou palavra-chave), sempre restrita às categorias reais do ambiente.
 *
 * Nada aqui grava dados nem cria regras: uma regra só nasce quando o usuário aceita.
 */

export type RuleField = "merchant" | "cnpj" | "contains";
export interface CategoryRule {
  id: string;
  match_field: RuleField;
  pattern: string;
  tx_type: "income" | "expense";
  category_id: string;
  active: boolean;
}
export interface HistoryTx {
  description: string;
  type: string;
  category_id: string | null;
  account_id?: string | null;
  card_id?: string | null;
  date?: string;
}
export type SuggestionSource = "regra" | "historico" | "ia" | "palavra-chave";
export interface CategorySuggestion {
  categoryId: string | null;
  source: SuggestionSource | null;
  reason: string | null;
  confidence: "high" | "medium" | "low";
  ruleId: string | null;
  /** quantas vezes este estabelecimento já foi lançado com esta categoria */
  historyCount: number;
  /** conta ou cartão usado da última vez com este estabelecimento */
  lastSource: { accountId: string | null; cardId: string | null } | null;
}

const STOP = new Set(["ltda", "me", "mei", "epp", "eireli", "sa", "s", "a", "cia", "de", "da", "do", "das", "dos", "e", "comercio", "com", "servicos", "ind", "industria", "filial", "loja", "unidade", "the"]);

/** Normaliza o nome de um estabelecimento/descrição para comparação: sem acentos, números, pontuação e sufixos societários. */
export function merchantKey(raw: string | null | undefined): string {
  const s = (raw ?? "")
    .normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
    .replace(/\(\d+\/\d+\)/g, " ")           // "(1/3)" de parcelas
    .replace(/\b(pagamento parcial|estorno)\b/g, " ")
    .replace(/[^a-z\s]/g, " ");
  const words = s.split(/\s+/).filter((w) => w.length > 1 && !STOP.has(w));
  return words.slice(0, 4).join(" ");
}

export const cleanCnpj = (c: string | null | undefined) => (c ?? "").toUpperCase().replace(/[^0-9A-Z]/g, "");

export function ruleMatches(rule: CategoryRule, input: { key: string; cnpj: string }): boolean {
  if (!rule.active) return false;
  if (rule.match_field === "cnpj") return !!input.cnpj && cleanCnpj(rule.pattern) === input.cnpj;
  const p = merchantKey(rule.pattern);
  if (!p || !input.key) return false;
  if (rule.match_field === "merchant") return input.key === p;
  return ` ${input.key} `.includes(` ${p} `) || input.key.includes(p);
}

const RANK: Record<RuleField, number> = { cnpj: 0, merchant: 1, contains: 2 };

export function suggestCategory(input: {
  text: string | null;
  cnpj?: string | null;
  type: "income" | "expense";
  rules: CategoryRule[];
  history: HistoryTx[];
  categories: { id: string; name: string; kind: string }[];
  fallback?: { categoryId: string | null; source: "ia" | "palavra-chave"; reason?: string | null } | null;
}): CategorySuggestion {
  const valid = new Set(input.categories.filter((c) => c.kind === input.type).map((c) => c.id));
  const name = (id: string) => input.categories.find((c) => c.id === id)?.name ?? "";
  const key = merchantKey(input.text);
  const cnpj = cleanCnpj(input.cnpj);
  const label = (input.text ?? "").trim().slice(0, 60);

  // histórico com o mesmo estabelecimento (só lançamentos do mesmo tipo e com categoria válida)
  const same = key ? input.history.filter((t) => t.type === input.type && merchantKey(t.description) === key) : [];
  const counts = new Map<string, number>();
  for (const t of same) if (t.category_id && valid.has(t.category_id)) counts.set(t.category_id, (counts.get(t.category_id) ?? 0) + 1);
  const latest = [...same].sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""))[0];
  const lastSource = latest && (latest.account_id || latest.card_id) ? { accountId: latest.account_id ?? null, cardId: latest.card_id ?? null } : null;

  // 1) regra
  const rule = input.rules
    .filter((r) => r.tx_type === input.type && valid.has(r.category_id) && ruleMatches(r, { key, cnpj }))
    .sort((a, b) => RANK[a.match_field] - RANK[b.match_field] || b.pattern.length - a.pattern.length)[0];
  if (rule) {
    return { categoryId: rule.category_id, source: "regra", ruleId: rule.id, confidence: "high", historyCount: counts.get(rule.category_id) ?? 0, lastSource,
      reason: `Sua regra: ${rule.match_field === "cnpj" ? "este CNPJ" : `“${rule.pattern}”`} → ${name(rule.category_id)}.` };
  }

  // 2) histórico
  const best = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
  if (best) {
    const total = [...counts.values()].reduce((a, b) => a + b, 0);
    const share = best[1] / total;
    const confidence = best[1] >= 2 && share >= 0.6 ? "high" : share >= 0.5 ? "medium" : "low";
    return { categoryId: best[0], source: "historico", ruleId: null, confidence, historyCount: best[1], lastSource,
      reason: best[1] === 1 ? `Da última vez, “${label}” foi lançado em ${name(best[0])}.` : `Você lançou ${best[1]} de ${total} compras parecidas em ${name(best[0])}.` };
  }

  // 3) IA / palavra-chave
  const fb = input.fallback;
  if (fb?.categoryId && valid.has(fb.categoryId)) {
    return { categoryId: fb.categoryId, source: fb.source, ruleId: null, confidence: "medium", historyCount: 0, lastSource,
      reason: fb.reason?.slice(0, 160) || (fb.source === "ia" ? `Sugerido pela IA pelo tipo de estabelecimento.` : `Sugerido pelas palavras da descrição.`) };
  }
  return { categoryId: null, source: null, ruleId: null, confidence: "low", historyCount: 0, lastSource, reason: null };
}

/**
 * Quando oferecer “manter essa preferência” (nunca cria sozinho):
 *  - o usuário corrigiu a categoria sugerida; ou
 *  - escolheu a mesma categoria que já usou ao menos 2 vezes para este estabelecimento.
 * Não oferece com estabelecimento ilegível/baixa confiança, sem categoria, ou se já existe regra.
 */
export function ruleOffer(input: {
  text: string | null;
  cnpj?: string | null;
  chosenCategoryId: string | null;
  suggestedCategoryId: string | null;
  suggestedSource: SuggestionSource | null;
  historyCount: number;
  lowConfidence: boolean;
  hasMatchingRule: boolean;
}): { field: RuleField; pattern: string; reason: "correcao" | "padrao" } | null {
  if (!input.chosenCategoryId || input.lowConfidence || input.hasMatchingRule) return null;
  const key = merchantKey(input.text);
  const cnpj = cleanCnpj(input.cnpj);
  if (!key && cnpj.length !== 14) return null;
  if (key && key.length < 3 && cnpj.length !== 14) return null;
  const field: RuleField = cnpj.length === 14 ? "cnpj" : "merchant";
  const pattern = field === "cnpj" ? cnpj : key;
  if (input.suggestedCategoryId && input.suggestedCategoryId !== input.chosenCategoryId) return { field, pattern, reason: "correcao" };
  if (input.suggestedSource === "historico" && input.suggestedCategoryId === input.chosenCategoryId && input.historyCount >= 2) return { field, pattern, reason: "padrao" };
  return null;
}
