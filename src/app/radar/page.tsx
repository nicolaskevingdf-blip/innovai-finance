import Link from "next/link";
import { AlertTriangle, Lightbulb, MessageSquareWarning, Star } from "lucide-react";
import { Card, CardHeader, Empty, Notice, PageHeader } from "@/components/ui";
import { loadRadar } from "@/lib/radar/data";
import { CRITERIA, GROUP_LABEL, GROUPS, QUADRANT, gaps, latestAverage, offers, quadrant } from "@/lib/radar/model";
import { BarRow, Kpi, SourceLink, fmtDay } from "./ui";
import { ImportResearchButton } from "./forms";
import { RESEARCH } from "@/lib/radar/research";

export const metadata = { title: "Visão geral" };
const link = "text-[13px] font-medium text-muted hover:text-fg";

export default async function RadarHome() {
  const R = await loadRadar();
  const names = new Map(R.competitors.map((c) => [c.id, c]));
  const gapList = gaps(R.features, R.support);
  const offeredBy = new Map<string, number>();
  for (const s of R.support) if (offers(s.status)) offeredBy.set(s.feature_id, (offeredBy.get(s.feature_id) ?? 0) + 1);
  const valued = R.features.map((f) => ({ f, n: offeredBy.get(f.id) ?? 0 })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n).slice(0, 8);
  const breadth = R.competitors.map((c) => ({ c, n: R.support.filter((s) => s.competitor_id === c.id && offers(s.status)).length })).sort((a, b) => b.n - a.n).slice(0, 8);
  const complaints = R.findings.filter((f) => f.kind === "complaint");
  const open = R.opportunities.filter((o) => !["entregue", "descartado"].includes(o.status));
  const first = open.filter((o) => quadrant(o.impact, o.effort) === "fazer").slice(0, 4);
  const dates = [...R.competitors.map((c) => c.researched_at), ...R.sources.map((s) => s.accessed_at), ...R.support.map((s) => s.checked_at)].filter(Boolean) as string[];
  const last = dates.sort().at(-1) ?? null;
  const innovaiYes = R.features.filter((f) => f.innovai === "yes").length;
  const byGroup = GROUPS.map((g) => { const fs = R.features.filter((f) => f.grp === g); return { g, total: fs.length, yes: fs.filter((f) => f.innovai === "yes").length + fs.filter((f) => f.innovai === "partial").length * 0.5 }; }).filter((x) => x.total);

  // Melhor avaliação interna por critério (apenas notas registradas com justificativa)
  const ranking = Object.keys(CRITERIA).map((crit) => {
    const best = R.competitors.map((c) => ({ c, s: latestAverage(R.ratings.filter((r) => r.competitor_id === c.id))[crit] })).filter((x) => x.s).sort((a, b) => b.s!.avg - a.s!.avg)[0];
    return best ? { crit, ...best } : null;
  }).filter(Boolean) as { crit: string; c: (typeof R.competitors)[number]; s: { avg: number; n: number } }[];

  if (!R.competitors.length) return (
    <><PageHeader eyebrow="Innovai Radar" title="Visão geral" />
      <Card><Empty title="Nenhuma pesquisa carregada ainda" text={`A pesquisa de mercado de ${RESEARCH.researched_at.split("-").reverse().join("/")} (${RESEARCH.competitors.length} concorrentes, com fontes) acompanha o aplicativo. Carregue para começar.`} action={<ImportResearchButton label="Carregar pesquisa" />} /></Card></>
  );

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Innovai Radar · inteligência competitiva" title="Visão geral" subtitle={<>Última atualização das pesquisas: <b className="text-fg">{fmtDay(last)}</b>. Dados com fonte; o que não foi verificado aparece como “Não confirmado”.</>} />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Kpi label="Concorrentes analisados" value={R.competitors.length} />
        <Kpi label="Funcionalidades pesquisadas" value={R.features.length} />
        <Kpi label="A Innovai já possui" value={innovaiYes} hint={`de ${R.features.length}`} tone="lime" />
        <Kpi label="Lacunas (concorrentes têm, nós não)" value={gapList.length} tone="warn" />
        <Kpi label="Oportunidades abertas" value={open.length} />
        <Kpi label="Fontes registradas" value={R.sources.length} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="O que estamos perdendo" subtitle="Recursos que a Innovai não tem (ou tem parcialmente) e concorrentes oferecem" action={<Link href="/radar/funcionalidades" className={link}>Ver tudo</Link>} />
          {gapList.length ? <ul className="px-4 pb-3 sm:px-5">{gapList.slice(0, 7).map(({ feature, competitors }) => <BarRow key={feature.id} label={<>{feature.name}{feature.innovai === "partial" && <span className="ml-1.5 text-[11.5px] text-warn">parcial</span>}</>} value={competitors} max={R.competitors.length} right={`${competitors} concorrente${competitors > 1 ? "s" : ""}`} tone="warn" />)}</ul> : <Empty title="Nenhuma lacuna registrada" />}
        </Card>
        <Card>
          <CardHeader title="Recursos mais oferecidos no mercado" subtitle="Quantos concorrentes analisados oferecem (confirmado ou anunciado)" />
          {valued.length ? <ul className="px-4 pb-3 sm:px-5">{valued.map(({ f, n }) => <BarRow key={f.id} label={<>{f.name} {f.innovai === "yes" ? <span className="ml-1 text-[11.5px] text-lime">✓ Innovai</span> : <span className="ml-1 text-[11.5px] text-warn">Innovai: {f.innovai === "partial" ? "parcial" : "não"}</span>}</>} value={n} max={R.competitors.length} />)}</ul> : <Empty title="Sem dados" />}
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Prioridades: fazer primeiro" subtitle="Alto impacto e baixo esforço na matriz de oportunidades" action={<Link href="/radar/oportunidades" className={link}>Matriz</Link>} />
          {first.length ? (
            <ul className="divide-y divide-line px-4 pb-2 sm:px-5">
              {first.map((o) => (
                <li key={o.id} className="flex items-start gap-3 py-3">
                  <Lightbulb size={17} className="mt-0.5 shrink-0 text-lime" />
                  <div className="min-w-0"><div className="text-[14px] font-medium">{o.title}</div><div className="text-[12.5px] text-muted">{o.benefit ?? o.description}</div><div className="mt-1 text-[11.5px] text-faint">Impacto {o.impact}/5 · Esforço {o.effort}/5{o.cost ? ` · ${o.cost}` : ""}</div></div>
                </li>
              ))}
            </ul>
          ) : <Empty title="Nenhuma oportunidade no quadrante" text={QUADRANT.fazer.hint} />}
        </Card>
        <Card>
          <CardHeader title="Cobertura da Innovai" subtitle="Por grupo de funcionalidades (parcial conta meio)" />
          <ul className="px-4 pb-3 sm:px-5">{byGroup.map((x) => <BarRow key={x.g} label={GROUP_LABEL[x.g]} value={x.yes} max={x.total} right={`${Math.round((x.yes / x.total) * 100)}%`} />)}</ul>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Problemas recorrentes nos concorrentes" subtitle="Opiniões de usuários e observações, com fonte" />
          {complaints.length ? (
            <ul className="divide-y divide-line px-4 pb-2 sm:px-5">
              {complaints.slice(0, 6).map((f) => (
                <li key={f.id} className="flex gap-3 py-3">
                  <MessageSquareWarning size={16} className="mt-0.5 shrink-0 text-warn" />
                  <div className="min-w-0 text-[13.5px]"><b className="font-medium">{f.competitor_id ? names.get(f.competitor_id)?.name : "Mercado"}:</b> {f.text}<div className="mt-1 flex flex-wrap items-center gap-2"><SourceLink url={f.source_url} /><span className="text-[11.5px] text-faint">{fmtDay(f.found_at)}</span></div></div>
                </li>
              ))}
            </ul>
          ) : <Empty title="Nenhuma reclamação registrada" />}
        </Card>
        <Card>
          <CardHeader title="Amplitude de recursos por concorrente" subtitle="Recursos confirmados ou anunciados (não é nota de qualidade)" action={<Link href="/radar/comparar" className={link}>Comparar</Link>} />
          <ul className="px-4 pb-3 sm:px-5">{breadth.map(({ c, n }) => <BarRow key={c.id} label={<Link href={`/radar/concorrentes/${c.slug}`} className="hover:underline">{c.name}</Link>} value={n} max={Math.max(...breadth.map((b) => b.n), 1)} tone="info" />)}</ul>
        </Card>
      </div>

      <Card>
        <CardHeader title="Melhor avaliação por categoria" subtitle="Avaliação interna da Innovai — não é uma classificação oficial do mercado" action={<Link href="/radar/notas" className={link}>Notas</Link>} />
        {ranking.length ? (
          <ul className="grid gap-x-6 px-4 pb-3 sm:grid-cols-2 sm:px-5">{ranking.map((r) => <li key={r.crit} className="flex items-center justify-between gap-3 border-t border-line py-2.5 text-[13.5px] first:border-t-0"><span className="text-muted">{CRITERIA[r.crit]}</span><span className="flex items-center gap-1.5"><Star size={13} className="text-lime" /> <b>{r.c.name}</b> <span className="num text-faint">{r.s.avg.toFixed(1)}</span></span></li>)}</ul>
        ) : (
          <div className="px-4 pb-5 sm:px-5"><Notice>Nenhuma nota registrada ainda. As notas são manuais, com justificativa, evidência e fonte. Elas não são geradas automaticamente. <Link href="/radar/notas" className="underline">Registrar a primeira</Link>.</Notice></div>
        )}
      </Card>

      {gapList.some((g) => g.feature.key === "open_finance") && (
        <Notice tone="warn"><AlertTriangle size={14} className="mr-1 inline" /> Open Finance aparece como lacuna, mas é também a principal fonte de reclamações dos concorrentes (conexões que quebram ou duplicam). Veja a análise em Oportunidades antes de priorizar.</Notice>
      )}
    </div>
  );
}
