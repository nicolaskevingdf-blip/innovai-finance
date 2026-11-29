import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Globe, Pencil, Plus, Smartphone, Star } from "lucide-react";
import { Badge, Card, CardHeader, Empty, Notice } from "@/components/ui";
import { Sheet } from "@/components/client";
import { loadRadar, requireRadarAdmin } from "@/lib/radar/data";
import { CRITERIA, EVIDENCE_LABEL, GROUP_LABEL, GROUPS, SEGMENT_LABEL, SOURCE_KIND_LABEL, latestAverage, type SupportStatus } from "@/lib/radar/model";
import { deleteRating, toggleFavorite } from "@/app/actions/radar";
import { EditCompetitorForm, FindingForm, RatingForm, SourceForm, SupportForm } from "../../forms";
import { EvidenceTag, SourceLink, StatusChip, fmtDay } from "../../ui";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  return { title: (await params).slug };
}

const platLabel = (v: unknown) => (v === true ? "Sim" : v === false ? "Não" : v === "partial" ? "Parcial" : "Não confirmado");

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [R, { user }] = await Promise.all([loadRadar(), requireRadarAdmin()]);
  const c = R.competitors.find((x) => x.slug === slug);
  if (!c) notFound();
  const sup = new Map(R.support.filter((s) => s.competitor_id === c.id).map((s) => [s.feature_id, s]));
  const findings = R.findings.filter((f) => f.competitor_id === c.id);
  const sources = R.sources.filter((s) => s.competitor_id === c.id);
  const ratings = R.ratings.filter((r) => r.competitor_id === c.id);
  const avg = latestAverage(ratings);
  const list = (title: string, items: string[], tone: string) => (
    <div><div className="eyebrow mb-2">{title}</div>{items.length ? <ul className="space-y-1.5">{items.map((x) => <li key={x} className={`text-[13.5px] leading-relaxed before:mr-2 before:content-['•'] ${tone}`}>{x}</li>)}</ul> : <p className="text-[13px] text-faint">Não registrado</p>}</div>
  );

  return (
    <div className="space-y-5">
      <Link href="/radar/concorrentes" className="inline-flex items-center gap-1.5 text-[13px] text-muted hover:text-fg"><ArrowLeft size={15} /> Concorrentes</Link>

      <header className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-surface-3 font-display text-[20px] font-semibold text-lime">{c.name.slice(0, 2).toUpperCase()}</span>
        <div className="min-w-0 flex-1">
          <h1 className="text-[24px] font-bold leading-tight sm:text-[28px]">{c.name}</h1>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted">
            <span>{SEGMENT_LABEL[c.segment]}</span><span>{c.country ?? "País não confirmado"}</span>
            {c.website && <a href={c.website} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1 text-lime hover:underline"><Globe size={13} /> Site oficial</a>}
            <span className="text-faint">Pesquisa: {fmtDay(c.researched_at)}</span>
          </div>
          {c.tags.length > 0 && <div className="mt-2 flex flex-wrap gap-1.5">{c.tags.map((t) => <Badge key={t}>#{t}</Badge>)}</div>}
        </div>
        <div className="flex gap-2">
          <form action={toggleFavorite}><input type="hidden" name="id" value={c.id} /><button className="btn-secondary btn-sm"><Star size={15} className={c.favorite ? "fill-lime text-lime" : ""} /> {c.favorite ? "Favorito" : "Favoritar"}</button></form>
          <Sheet title={`Editar ficha · ${c.name}`} wide trigger={<button className="btn-primary btn-sm"><Pencil size={15} /> Editar ficha</button>}><EditCompetitorForm c={c} /></Sheet>
        </div>
      </header>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-2">
          <div className="eyebrow mb-2">Resumo</div>
          <p className="text-[14px] leading-relaxed text-muted">{c.summary ?? "Não registrado"}</p>
          {c.audience && <p className="mt-3 text-[13.5px]"><span className="text-faint">Público-alvo:</span> {c.audience}</p>}
          {c.notes && <div className="mt-4 rounded-xl border border-line bg-surface-2 p-3 text-[13.5px] leading-relaxed"><div className="eyebrow mb-1">Observações</div>{c.notes}</div>}
        </Card>
        <Card className="p-5">
          <div className="eyebrow mb-2">Preços e planos</div>
          <p className="text-[13.5px] leading-relaxed text-muted">{c.pricing ?? "Não confirmado"}</p>
          {c.plans.length > 0 && <ul className="mt-3 space-y-2">{c.plans.map((p) => <li key={p.name} className="rounded-lg border border-line px-3 py-2 text-[13px]"><b>{p.name}</b>{p.price && <span className="num ml-1.5 text-lime">{p.price}</span>}{p.note && <div className="text-[12px] text-faint">{p.note}</div>}</li>)}</ul>}
          <div className="eyebrow mb-2 mt-4 flex items-center gap-1.5"><Smartphone size={12} /> Plataformas</div>
          <div className="grid grid-cols-3 gap-2 text-center text-[12.5px]">{(["android", "ios", "web"] as const).map((k) => <div key={k} className="rounded-lg border border-line py-2"><div className="text-faint">{k === "ios" ? "iOS" : k === "web" ? "Web" : "Android"}</div><div className="font-medium">{platLabel(c.platforms?.[k])}</div></div>)}</div>
        </Card>
      </div>

      <Card className="grid gap-5 p-5 sm:grid-cols-2 lg:grid-cols-4">
        {list("Pontos fortes", c.strengths, "text-fg")}
        {list("Pontos fracos", c.weaknesses, "text-fg")}
        {list("Diferenciais", c.differentiators, "text-fg")}
        {list("Oportunidades para a Innovai", c.opportunities, "text-lime")}
      </Card>

      <Card>
        <CardHeader title="Recursos" subtitle="Toque em um recurso para registrar evidência e fonte. Sem registro = Não confirmado." />
        <div className="px-4 pb-4 sm:px-5">
          {GROUPS.map((g) => {
            const fs = R.features.filter((f) => f.grp === g);
            return (
              <section key={g} className="mt-4 first:mt-1">
                <div className="eyebrow mb-1.5">{GROUP_LABEL[g]}</div>
                <ul className="divide-y divide-line rounded-xl border border-line">
                  {fs.map((f) => {
                    const s = sup.get(f.id);
                    const st: SupportStatus = s?.status ?? "unconfirmed";
                    return (
                      <li key={f.id}>
                        <Sheet title={f.name} trigger={
                          <button className="flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-surface-2">
                            <span className="min-w-0 flex-1"><span className="block truncate text-[13.5px]">{f.name}</span>{s?.note && <span className="block truncate text-[12px] text-faint">{s.note}</span>}</span>
                            {s && <span className="hidden sm:inline"><EvidenceTag evidence={s.evidence} /></span>}
                            <StatusChip status={st} />
                          </button>
                        }>
                          {s && <div className="mb-3 flex flex-wrap items-center gap-2 text-[12.5px]"><StatusChip status={s.status} /><EvidenceTag evidence={s.evidence} /><SourceLink url={s.source_url} /><span className="text-faint">verificado em {fmtDay(s.checked_at)}</span></div>}
                          <SupportForm competitorId={c.id} feature={f} current={s} />
                        </Sheet>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Reclamações e elogios" subtitle="Opiniões de usuários com fonte" action={<Sheet title="Novo registro" trigger={<button className="btn-ghost btn-sm"><Plus size={15} /> Adicionar</button>}><FindingForm competitorId={c.id} /></Sheet>} />
          {findings.length ? <ul className="divide-y divide-line px-4 pb-2 sm:px-5">{findings.map((f) => <li key={f.id} className="py-3 text-[13.5px]"><Badge tone={f.kind === "complaint" ? "warn" : "lime"}>{f.kind === "complaint" ? "Reclamação" : "Elogio"}</Badge> <span className="ml-1">{f.text}</span><div className="mt-1 flex flex-wrap items-center gap-2"><EvidenceTag evidence={f.evidence} /><SourceLink url={f.source_url} /><span className="text-[11.5px] text-faint">{fmtDay(f.found_at)}</span></div></li>)}</ul> : <Empty title="Nenhum registro" />}
        </Card>
        <Card>
          <CardHeader title="Fontes consultadas" action={<Sheet title="Registrar fonte" trigger={<button className="btn-ghost btn-sm"><Plus size={15} /> Fonte</button>}><SourceForm competitorId={c.id} /></Sheet>} />
          {sources.length ? <ul className="divide-y divide-line px-4 pb-2 sm:px-5">{sources.map((s) => <li key={s.id} className="py-2.5"><SourceLink url={s.url} label={s.title ?? undefined} /><div className="text-[11.5px] text-faint">{SOURCE_KIND_LABEL[s.kind]} · acesso {fmtDay(s.accessed_at)}{s.note ? ` · ${s.note}` : ""}</div></li>)}</ul> : <Empty title="Nenhuma fonte" />}
        </Card>
      </div>

      <Card>
        <CardHeader title="Notas internas" subtitle="Avaliação da Innovai (0–10), não oficial. Cada nota exige justificativa e evidência." action={<Sheet title={`Nota · ${c.name}`} trigger={<button className="btn-ghost btn-sm"><Plus size={15} /> Nota</button>}><RatingForm competitorId={c.id} rater={user.email ?? undefined} /></Sheet>} />
        {Object.keys(avg).length > 0 && <div className="flex flex-wrap gap-2 px-4 pt-3 sm:px-5">{Object.entries(avg).map(([k, v]) => <Badge key={k} tone="info">{CRITERIA[k]}: <b className="num">{v.avg.toFixed(1)}</b></Badge>)}</div>}
        {ratings.length ? (
          <ul className="divide-y divide-line px-4 pb-2 sm:px-5">
            {ratings.map((r) => (
              <li key={r.id} className="flex gap-3 py-3 text-[13.5px]">
                <span className="num flex size-10 shrink-0 items-center justify-center rounded-xl bg-surface-3 font-semibold text-lime">{Number(r.score).toFixed(1)}</span>
                <div className="min-w-0 flex-1"><b className="font-medium">{CRITERIA[r.criterion]}</b><p className="text-muted">{r.justification}</p>{r.evidence && <p className="text-[12.5px] text-faint">Evidência: {r.evidence}</p>}<div className="mt-1 flex flex-wrap items-center gap-2 text-[11.5px] text-faint"><span>{r.rater} · {fmtDay(r.rated_at)}</span><SourceLink url={r.source_url} /></div></div>
                <form action={deleteRating}><input type="hidden" name="id" value={r.id} /><button className="btn-ghost btn-sm text-faint" aria-label="Excluir nota">×</button></form>
              </li>
            ))}
          </ul>
        ) : <div className="px-4 pb-5 pt-2 sm:px-5"><Notice>Sem notas. Avalie apenas com base em evidência (teste próprio, reviews, lojas). Informação insuficiente = não avaliar.</Notice></div>}
      </Card>
      <p className="text-[12px] text-faint">Tipos de evidência: {Object.values(EVIDENCE_LABEL).join(" · ")}.</p>
    </div>
  );
}
