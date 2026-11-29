import { Plus } from "lucide-react";
import { Card, CardHeader, Notice, PageHeader, Tabs } from "@/components/ui";
import { Sheet } from "@/components/client";
import { loadRadar, requireRadarAdmin } from "@/lib/radar/data";
import { CRITERIA, latestAverage } from "@/lib/radar/model";
import { RatingForm } from "../forms";
import { BarRow, SourceLink, fmtDay } from "../ui";

export const metadata = { title: "Notas e ranking" };

export default async function Page({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  const sp = await searchParams;
  const [R, { user }] = await Promise.all([loadRadar(), requireRadarAdmin()]);
  const crit = Object.keys(CRITERIA).includes(sp.c ?? "") ? sp.c! : "ux";
  const names = new Map(R.competitors.map((c) => [c.id, c.name]));
  const ranking = R.competitors.map((c) => ({ c, s: latestAverage(R.ratings.filter((r) => r.competitor_id === c.id))[crit] })).filter((x) => x.s).sort((a, b) => b.s!.avg - a.s!.avg);
  return (
    <div className="space-y-5">
      <PageHeader eyebrow="Innovai Radar" title="Notas e ranking" subtitle="Avaliação interna da Innovai (0–10). Não é uma classificação oficial do mercado."
        actions={<Sheet title="Nova nota" trigger={<button className="btn-primary btn-sm"><Plus size={16} /> Nova nota</button>}><RatingForm competitors={R.competitors.map((c) => ({ id: c.id, name: c.name }))} rater={user.email ?? undefined} /></Sheet>} />
      <Notice>Regra: só atribua nota com evidência (teste próprio, avaliações em lojas, reviews). Sem informação suficiente, não avalie. O ranking usa a nota mais recente de cada avaliador por critério.</Notice>
      <Tabs active={crit} items={Object.entries(CRITERIA).map(([k, v]) => ({ key: k, label: v, href: `/radar/notas?c=${k}` }))} />
      <Card>
        <CardHeader title={`Ranking · ${CRITERIA[crit]}`} subtitle={`${ranking.length} concorrente(s) avaliado(s) neste critério`} />
        {ranking.length ? <ul className="px-4 pb-3 sm:px-5">{ranking.map(({ c, s }) => <BarRow key={c.id} label={c.name} value={s!.avg} max={10} right={`${s!.avg.toFixed(1)} · ${s!.n} avaliação(ões)`} />)}</ul> : <div className="px-4 pb-5 pt-2 text-[13.5px] text-muted sm:px-5">Nenhuma nota neste critério ainda.</div>}
      </Card>
      <Card>
        <CardHeader title="Todas as notas" subtitle="Com justificativa, evidência, fonte, data e avaliador" />
        {R.ratings.length ? (
          <ul className="divide-y divide-line px-4 pb-2 sm:px-5">
            {R.ratings.map((r) => <li key={r.id} className="py-3 text-[13.5px]"><b>{names.get(r.competitor_id)}</b> · {CRITERIA[r.criterion]} · <span className="num font-semibold text-lime">{Number(r.score).toFixed(1)}</span><p className="text-muted">{r.justification}</p>{r.evidence && <p className="text-[12.5px] text-faint">Evidência: {r.evidence}</p>}<div className="mt-1 flex flex-wrap items-center gap-2 text-[11.5px] text-faint">{r.rater} · {fmtDay(r.rated_at)} <SourceLink url={r.source_url} /></div></li>)}
          </ul>
        ) : <div className="px-4 pb-5 pt-2 text-[13.5px] text-muted sm:px-5">Nenhuma nota registrada.</div>}
      </Card>
    </div>
  );
}
