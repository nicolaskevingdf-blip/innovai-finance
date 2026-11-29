import features from "./features.json";
import research from "./pesquisa-2026-11-29.json";

/**
 * Pesquisa de mercado versionada junto com o código (fonte de verdade revisável).
 * Para uma nova rodada de pesquisa: adicione um arquivo novo, troque o import e use "Importar pesquisa" no Radar.
 * Ausência de um recurso em "support" significa "Não confirmado" (nunca "não possui").
 */
export type FeatureRow = [key: string, grp: string, name: string, description: string, innovai: "yes" | "partial" | "no", note: string];
type Tuple4 = [string, string, string, string];
export interface ResearchCompetitor {
  slug: string; name: string; website: string; country: string; segment: string; audience: string; summary: string; pricing: string;
  plans: { name: string; price?: string; note?: string }[]; platforms: Record<string, boolean | string | null>;
  strengths: string[]; weaknesses: string[]; differentiators: string[]; opportunities: string[]; tags: string[];
  support: Record<string, Tuple4>; findings: Tuple4[]; sources: Tuple4[];
}
export interface ResearchOpportunity {
  title: string; description: string; problem: string; competitors: string[]; evidence: string; benefit: string; differentiator: string;
  complexity: number; cost: string; impact: number; effort: number; priority: number; status: string;
}
export const RESEARCH = research as unknown as {
  researched_at: string; method: string; competitors: ResearchCompetitor[]; market_findings: Tuple4[]; market_sources: Tuple4[]; opportunities: ResearchOpportunity[];
};
export const FEATURES = features as unknown as FeatureRow[];
