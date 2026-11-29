/** Rótulos e regras do Innovai Radar (funções puras, testáveis). */
export type SupportStatus = "yes" | "partial" | "no" | "unconfirmed" | "premium";
export type Evidence = "confirmed" | "announced" | "observed" | "user_opinion" | "hypothesis";
export type InnovaiStatus = "yes" | "partial" | "no";

export const STATUS_LABEL: Record<SupportStatus, string> = { yes: "Possui", partial: "Parcial", no: "Não possui", unconfirmed: "Não confirmado", premium: "Premium (pago)" };
export const EVIDENCE_LABEL: Record<Evidence, string> = { confirmed: "Confirmado", announced: "Anunciado", observed: "Observado", user_opinion: "Opinião de usuário", hypothesis: "Hipótese" };
export const GROUP_LABEL: Record<string, string> = {
  organizacao: "Organização financeira", planejamento: "Planejamento", inteligencia: "Inteligência", documentos: "Documentos",
  conexoes: "Conexões", empresarial: "Finanças empresariais", experiencia: "Experiência",
};
export const GROUPS = Object.keys(GROUP_LABEL);
export const SEGMENT_LABEL: Record<string, string> = { personal: "Pessoal", business: "Empresarial", both: "Pessoal e empresarial", niche: "Nicho" };
export const SOURCE_KIND_LABEL: Record<string, string> = { official: "Oficial", store: "Loja de apps", review: "Review", community: "Comunidade", press: "Imprensa", academic: "Acadêmico", other: "Outro" };
export const CRITERIA: Record<string, string> = {
  ux: "Experiência do usuário", facilidade: "Facilidade de uso", organizacao: "Organização financeira", recursos: "Recursos",
  ia: "Inteligência artificial", automacao: "Automação", empresarial: "Gestão empresarial", mobile: "Mobile",
  personalizacao: "Personalização", custo_beneficio: "Custo-benefício", seguranca: "Segurança e confiança",
};
export const OPP_STATUS: Record<string, string> = { ideia: "Ideia", avaliando: "Avaliando", planejado: "Planejado", em_desenvolvimento: "Em desenvolvimento", entregue: "Entregue", descartado: "Descartado" };

/** Recurso "disponível" para comparação de lacunas: possui (grátis ou pago) ou parcialmente. */
export const offers = (s?: SupportStatus | null) => s === "yes" || s === "premium" || s === "partial";

export type Quadrant = "fazer" | "planejar" | "avaliar" | "evitar";
export const QUADRANT: Record<Quadrant, { label: string; hint: string }> = {
  fazer: { label: "Fazer primeiro", hint: "Alto impacto, baixo esforço" },
  planejar: { label: "Planejar", hint: "Alto impacto, alto esforço" },
  avaliar: { label: "Avaliar", hint: "Baixo impacto, baixo esforço" },
  evitar: { label: "Evitar por enquanto", hint: "Baixo impacto, alto esforço" },
};
/** Impacto e esforço de 1 a 5. Alto impacto = 4 ou 5; baixo esforço = até 3. */
export function quadrant(impact: number, effort: number): Quadrant {
  const hi = impact >= 4, easy = effort <= 3;
  return hi && easy ? "fazer" : hi ? "planejar" : easy ? "avaliar" : "evitar";
}

/** Média das notas mais recentes por critério (uma avaliação por avaliador e critério). */
export function latestAverage(ratings: { criterion: string; score: number; rater: string; rated_at: string; created_at?: string }[]) {
  const latest = new Map<string, (typeof ratings)[number]>();
  for (const r of ratings) {
    const k = `${r.criterion}|${r.rater.toLowerCase()}`;
    const cur = latest.get(k);
    if (!cur || r.rated_at > cur.rated_at || (r.rated_at === cur.rated_at && (r.created_at ?? "") > (cur.created_at ?? ""))) latest.set(k, r);
  }
  const by = new Map<string, number[]>();
  for (const r of latest.values()) by.set(r.criterion, [...(by.get(r.criterion) ?? []), Number(r.score)]);
  const out: Record<string, { avg: number; n: number }> = {};
  for (const [c, xs] of by) out[c] = { avg: Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10, n: xs.length };
  return out;
}

/** Lacunas: recursos que a Innovai não tem (ou tem parcialmente) e que algum concorrente oferece. */
export function gaps<F extends { id: string; innovai: InnovaiStatus }>(features: F[], support: { feature_id: string; status: SupportStatus }[]) {
  const offered = new Map<string, number>();
  for (const s of support) if (offers(s.status)) offered.set(s.feature_id, (offered.get(s.feature_id) ?? 0) + 1);
  return features.filter((f) => f.innovai !== "yes" && (offered.get(f.id) ?? 0) > 0).map((f) => ({ feature: f, competitors: offered.get(f.id) ?? 0 })).sort((a, b) => b.competitors - a.competitors);
}
