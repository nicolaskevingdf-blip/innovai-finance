import clsx from "clsx";
import { Plus } from "lucide-react";
import { Badge, Card, CardHeader, Empty, PageHeader, Tabs } from "@/components/ui";
import { Sheet } from "@/components/client";
import { loadRadar } from "@/lib/radar/data";
import { OPP_STATUS, QUADRANT, quadrant, type Quadrant } from "@/lib/radar/model";
import { OpportunityForm } from "../forms";

export const metadata = { title: "Oportunidades de produto" };
const Q_STYLE: Record<Quadrant, string> = { fazer: "border-lime/40 bg-lime-soft/40", planejar: "border-info/30 bg-info-soft/40", avaliar: "border-line bg-surface-2", evitar: "border-neg/25 bg-neg-soft/30" };
const Q_ORDER: Quadrant[] = ["planejar", "fazer", "evitar", "avaliar"]; // grade: linha de cima = alto impacto

export default async function Page({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  const sp = await searchParams;
  const R = await loadRadar();
  const comps = R.competitors.map((c) => ({ slug: c.slug, name: c.name }));
  const names = new Map(comps.map((c) => [c.slug, c.name]));
  const showAll = sp.s === "todas";
  const ops = R.opportunities.filter((o) => showAll || !["entregue", "descartado"].includes(o.status));
  const ranked = [...ops].sort((a, b) => (a.priority ?? 99) - (b.priority ?? 99) || b.impact - a.impact || a.effort - b.effort);

  return (
    <div className="space-y-5">
      <PageHeader eyebrow="Innovai Radar" title="Oportunidades de produto" subtitle="O que vale a pena construir, com evidência. Não é para fazer tudo: a matriz mostra onde começar."
        actions={<Sheet title="Nova oportunidade" wide trigger={<button className="btn-primary btn-sm"><Plus size={16} /> Nova</button>}><OpportunityForm competitors={comps} /></Sheet>} />
      <Tabs active={showAll ? "todas" : ""} items={[{ key: "", label: "Abertas", href: "/radar/oportunidades" }, { key: "todas", label: "Incluir entregues e descartadas", href: "/radar/oportunidades?s=todas" }]} />

      <Card className="p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between text-[12px] text-faint"><span>↑ Impacto</span><span>Esforço →</span></div>
        <div className="grid grid-cols-2 gap-2.5">
          {Q_ORDER.map((q) => {
            const items = ops.filter((o) => quadrant(o.impact, o.effort) === q);
            return (
              <div key={q} className={clsx("min-h-36 rounded-xl border p-3", Q_STYLE[q])}>
                <div className="text-[13px] font-semibold">{QUADRANT[q].label}</div>
                <div className="mb-2 text-[11px] text-faint">{QUADRANT[q].hint}</div>
                <ul className="space-y-1.5">{items.map((o) => <li key={o.id} className="rounded-lg bg-bg/60 px-2.5 py-1.5 text-[12.5px] leading-snug">{o.title} <span className="num text-faint">({o.impact}/{o.effort})</span></li>)}</ul>
                {!items.length && <div className="text-[12px] text-faint">—</div>}
              </div>
            );
          })}
        </div>
        <p className="mt-3 text-[11.5px] text-faint">Alto impacto = 4 ou 5. Baixo esforço = até 3. (impacto/esforço entre parênteses)</p>
      </Card>

      <Card>
        <CardHeader title="Lista priorizada" subtitle="Ordem: prioridade definida, depois maior impacto e menor esforço" />
        {ranked.length ? (
          <ol className="divide-y divide-line px-4 pb-2 sm:px-5">
            {ranked.map((o, i) => {
              const q = quadrant(o.impact, o.effort);
              return (
                <li key={o.id} className="py-4">
                  <div className="flex items-start gap-3">
                    <span className="num flex size-8 shrink-0 items-center justify-center rounded-lg bg-surface-3 text-[13px] font-semibold">{i + 1}</span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5"><span className="text-[15px] font-semibold">{o.title}</span><Badge tone={q === "fazer" ? "lime" : q === "planejar" ? "info" : q === "evitar" ? "neg" : "neutral"}>{QUADRANT[q].label}</Badge><Badge>{OPP_STATUS[o.status]}</Badge></div>
                      {o.description && <p className="mt-1 text-[13.5px] text-muted">{o.description}</p>}
                      <dl className="mt-2 grid gap-x-6 gap-y-1.5 text-[12.5px] sm:grid-cols-2">
                        {o.problem && <div><dt className="inline text-faint">Problema: </dt><dd className="inline">{o.problem}</dd></div>}
                        {o.benefit && <div><dt className="inline text-faint">Benefício: </dt><dd className="inline">{o.benefit}</dd></div>}
                        {o.differentiator && <div><dt className="inline text-faint">Diferencial Innovai: </dt><dd className="inline text-lime">{o.differentiator}</dd></div>}
                        {o.cost && <div><dt className="inline text-faint">Custo: </dt><dd className="inline">{o.cost}</dd></div>}
                        {o.evidence && <div className="sm:col-span-2"><dt className="inline text-faint">Evidências: </dt><dd className="inline">{o.evidence}</dd></div>}
                        {o.competitors.length > 0 && <div className="sm:col-span-2"><dt className="inline text-faint">Já oferecem: </dt><dd className="inline">{o.competitors.map((s) => names.get(s) ?? s).join(", ")}</dd></div>}
                      </dl>
                      <div className="mt-2 text-[11.5px] text-faint">Impacto {o.impact}/5 · Esforço {o.effort}/5{o.complexity ? ` · Complexidade ${o.complexity}/5` : ""} · identificada em {o.identified_at.split("-").reverse().join("/")}</div>
                    </div>
                    <Sheet title="Editar oportunidade" wide trigger={<button className="btn-ghost btn-sm shrink-0">Editar</button>}><OpportunityForm o={o} competitors={comps} /></Sheet>
                  </div>
                </li>
              );
            })}
          </ol>
        ) : <Empty title="Nenhuma oportunidade" />}
      </Card>
    </div>
  );
}
