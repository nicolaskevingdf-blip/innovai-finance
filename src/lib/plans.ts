/** Controle de recursos por plano. `plan_code`/`features` já são do plano EFETIVO (teste ou período pago vencido cai no grátis). */
export type Feature =
  | "transactions" | "categories" | "dashboard" | "budget" | "goals_basic" | "goals_advanced" | "ai" | "reports_advanced"
  | "cards" | "imports" | "shared" | "payables" | "receivables" | "cashflow_basic" | "projections" | "cash_closing"
  | "contacts" | "documents" | "multi_unit" | "permissions_advanced" | "integrations";

export interface Subscription {
  plan_code: string; status: "beta" | "trialing" | "active" | "past_due" | "canceled"; features: string[];
  paid_plan_code?: string; trial_ends_at?: string | null; current_period_end?: string | null;
  billing_cycle?: "month" | "year" | null; founder?: boolean; expired?: boolean;
}

export function hasFeature(sub: Subscription | null, f: Feature): boolean {
  if (!sub) return false;
  return sub.features.includes(f);
}

export const STATUS_LABEL: Record<Subscription["status"], string> = {
  beta: "Beta — acesso completo", trialing: "Período de teste", active: "Ativa", past_due: "Pagamento pendente", canceled: "Cancelada",
};

export type Cycle = "month" | "year";
export interface PlanPrice { code: string; name: string; audience: "personal" | "business"; tagline: string | null; features: string[]; limits: Record<string, number>; price_month: number; price_year: number; founder_month: number | null; founder_year: number | null }

/** Preço cobrado: o de fundador vale enquanto houver vagas ou se o ambiente já é fundador. */
export function priceFor(p: PlanPrice, cycle: Cycle, founder: boolean): number {
  const normal = Number(cycle === "year" ? p.price_year : p.price_month);
  const f = cycle === "year" ? p.founder_year : p.founder_month;
  return founder && f != null ? Number(f) : normal;
}

export const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** Dias inteiros restantes até a data (mínimo 0). */
export function daysLeft(iso: string | null | undefined, now = Date.now()): number {
  if (!iso) return 0;
  return Math.max(0, Math.ceil((new Date(iso).getTime() - now) / 864e5));
}

/** Situação do plano em uma frase, para avisos. null = nada a avisar. */
export function planNotice(sub: Subscription | null, now = Date.now()): { tone: "info" | "warn"; text: string } | null {
  if (!sub || sub.status === "beta") return null;
  if (sub.expired) return { tone: "warn", text: sub.status === "trialing" ? "Seu período de teste acabou. Seus dados estão guardados; assine para voltar a usar todos os recursos." : "Seu plano venceu. Seus dados estão guardados; renove para voltar a usar todos os recursos." };
  if (sub.status === "trialing") { const d = daysLeft(sub.trial_ends_at, now); return d <= 3 ? { tone: "info", text: `Seu teste grátis termina em ${d <= 1 ? "1 dia" : `${d} dias`}.` } : null; }
  const d = daysLeft(sub.current_period_end, now);
  return d <= 5 ? { tone: "info", text: d === 0 ? "Seu plano vence hoje." : `Seu plano vence em ${d === 1 ? "1 dia" : `${d} dias`}.` } : null;
}

/** O que cada plano vendido oferece, em linguagem de cliente (página de preços e Meu plano). */
export const PLAN_HIGHLIGHTS: Record<string, string[]> = {
  personal_free: ["Lançamentos, categorias e painel", "Planejamento e orçamento do mês", "Até 3 contas e 2 metas", "Leitura de notas sem IA"],
  personal_premium: ["Tudo do Grátis, sem limite de contas e metas", "Caixa de Entrada com IA: foto de nota, áudio e texto", "Cartões, faturas e parcelas", "Relatórios avançados e importação de extratos", "Compartilhar com a família"],
  business_starter: ["Contas a pagar e a receber", "Fluxo de caixa", "Contas do mês e categorias da empresa", "Até 2 usuários"],
  business_pro: ["Tudo do Inicial", "Caixa de Entrada com IA", "Projeções e relatórios avançados", "Fechamento de caixa, clientes, fornecedores e documentos", "Até 10 usuários"],
};

export const PLAN_STATUS_TEXT = (sub: Subscription | null): string => {
  if (!sub) return "—";
  if (sub.status === "beta") return "Beta: acesso completo, sem cobrança";
  if (sub.expired) return sub.status === "trialing" ? "Teste encerrado" : "Vencido";
  if (sub.status === "trialing") return `Teste grátis: ${daysLeft(sub.trial_ends_at)} dia(s) restantes`;
  return `Ativo até ${sub.current_period_end ? new Date(sub.current_period_end).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }) : "—"}`;
};
