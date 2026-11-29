import { Card, CardHeader, Notice, PageHeader } from "@/components/ui";
import { createClient } from "@/lib/supabase/server";
import { requireRadarAdmin } from "@/lib/radar/data";
import { Kpi } from "../ui";

export const metadata = { title: "Consumo de IA" };
// Preço de tabela do modelo padrão (Claude Haiku 5.5), por milhão de tokens. Confira a tabela vigente.
const PRICE_IN = 0.10, PRICE_OUT = 0.50;
const KIND: Record<string, string> = { document: "Documentos", text: "Textos", voice: "Áudios", statement: "Extratos" };
const STATUS: Record<string, string> = { pending: "aguardando", processing: "processando", ready: "para revisão", confirmed: "confirmados", discarded: "descartados", error: "erro" };

type M = { days: number; ai: { requests: number; input_tokens: number; output_tokens: number; users: number; max_user_day: number }; ai_by_day: { day: string; requests: number; input_tokens: number; output_tokens: number; users: number }[]; inbox: Record<string, number>; inbox_engine: Record<string, number>; rules: { active: number; total: number; from_corrections: number; hits: number } };

/** Métricas agregadas (somente contagens). Nenhum conteúdo de usuário é lido ou exibido. */
export default async function ConsumoPage({ searchParams }: { searchParams: Promise<{ dias?: string }> }) {
  await requireRadarAdmin();
  const days = Math.min(Math.max(Number((await searchParams).dias) || 30, 1), 365);
  const sb = await createClient();
  const { data, error } = await sb.rpc("admin_intelligence_metrics", { p_days: days });
  if (error || !data) return <><PageHeader eyebrow="Innovai Radar" title="Consumo de IA" /><Notice tone="warn">Não foi possível carregar as métricas.</Notice></>;
  const m = data as M;
  const usd = (i: number, o: number) => (i * PRICE_IN + o * PRICE_OUT) / 1e6;
  const total = usd(m.ai.input_tokens, m.ai.output_tokens);
  const kinds = Object.keys(KIND).map((k) => ({ k, rows: Object.entries(m.inbox).filter(([key]) => key.startsWith(k + ":")).map(([key, n]) => [key.split(":")[1], n] as const) })).filter((x) => x.rows.length);
  const ai = m.inbox_engine.claude ?? 0, free = (m.inbox_engine.local ?? 0) + (m.inbox_engine.parser ?? 0) + (m.inbox_engine.cache ?? 0);
  return (
    <div className="space-y-5">
      <PageHeader eyebrow="Innovai Radar · operação" title="Consumo de IA e da Caixa de Entrada" subtitle={<>Últimos {days} dias. Apenas contagens agregadas: nenhum documento, texto ou valor de usuário é exibido.</>}
        actions={[7, 30, 90].map((d) => <a key={d} href={`?dias=${d}`} data-active={d === days} className="chip">{d} dias</a>)} />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Kpi label="Chamadas à IA" value={m.ai.requests} />
        <Kpi label="Usuários que usaram IA" value={m.ai.users} />
        <Kpi label="Custo estimado (US$)" value={total.toFixed(2)} hint="preço de tabela" tone="lime" />
        <Kpi label="Custo por usuário (US$)" value={m.ai.users ? (total / m.ai.users).toFixed(3) : "0"} />
        <Kpi label="Maior uso de 1 usuário/dia" value={m.ai.max_user_day} hint={`limite: ${process.env.AI_DAILY_LIMIT ?? 30}`} tone="warn" />
        <Kpi label="Itens sem custo de IA" value={free} hint={`${ai} com IA`} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Uso por dia" subtitle="Chamadas, tokens e custo estimado" />
          <div className="overflow-x-auto px-4 pb-4 sm:px-5">
            <table className="w-full min-w-[420px] text-[13px]"><thead><tr className="text-left text-faint"><th className="py-2 font-medium">Dia</th><th className="font-medium">Chamadas</th><th className="font-medium">Usuários</th><th className="font-medium">Tokens (entrada/saída)</th><th className="text-right font-medium">US$</th></tr></thead>
              <tbody className="divide-y divide-line">{[...m.ai_by_day].reverse().map((d) => <tr key={d.day}><td className="py-2">{d.day.split("-").reverse().join("/")}</td><td className="num">{d.requests}</td><td className="num">{d.users}</td><td className="num">{d.input_tokens.toLocaleString("pt-BR")} / {d.output_tokens.toLocaleString("pt-BR")}</td><td className="num text-right">{usd(d.input_tokens, d.output_tokens).toFixed(3)}</td></tr>)}
                {!m.ai_by_day.length && <tr><td colSpan={5} className="py-4 text-center text-muted">Sem uso no período.</td></tr>}</tbody></table>
          </div>
        </Card>
        <Card>
          <CardHeader title="Caixa de entrada" subtitle="Itens recebidos por tipo e situação" />
          <ul className="space-y-3 px-4 pb-4 pt-2 text-[13.5px] sm:px-5">
            {kinds.length ? kinds.map(({ k, rows }) => <li key={k}><div className="font-medium">{KIND[k]}</div><div className="mt-0.5 text-muted">{rows.map(([s, n]) => `${n} ${STATUS[s] ?? s}`).join(" · ")}</div></li>) : <li className="text-muted">Nenhum item no período.</li>}
            <li className="border-t border-line pt-3 text-muted">Regras inteligentes: <b className="text-fg">{m.rules.active}</b> ativas de {m.rules.total} ({m.rules.from_corrections} de correções) · aplicadas {m.rules.hits}×</li>
          </ul>
        </Card>
      </div>
      <Notice>Custo calculado com o preço de tabela do Claude Haiku 5.5 (US$ {PRICE_IN.toFixed(2)} entrada / US$ {PRICE_OUT.toFixed(2)} saída por milhão de tokens). Se `AI_MODEL` apontar para outro modelo, o valor real será diferente.</Notice>
    </div>
  );
}
