import { Badge, Card, CardHeader, Empty, PageHeader } from "@/components/ui";
import { loadRadar } from "@/lib/radar/data";
import { QUADRANT, quadrant } from "@/lib/radar/model";
import { OpportunityForm } from "../forms";

export const metadata = { title: "Ideias" };

/** Caixa de entrada de ideias: registre rápido; depois avalie na matriz de oportunidades. */
export default async function Page() {
  const R = await loadRadar();
  const ideas = R.opportunities.filter((o) => o.status === "ideia" || o.status === "avaliando");
  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_24rem]">
      <div>
        <PageHeader eyebrow="Innovai Radar" title="Ideias" subtitle="Ideias e itens em avaliação. Quando fizer sentido, mude o status para “Planejado” em Oportunidades." />
        <Card>
          {ideas.length ? (
            <ul className="divide-y divide-line px-4 py-1 sm:px-5">
              {ideas.map((o) => <li key={o.id} className="py-3"><div className="flex flex-wrap items-center gap-1.5"><span className="font-medium">{o.title}</span><Badge>{o.status === "ideia" ? "Ideia" : "Avaliando"}</Badge><Badge tone="info">{QUADRANT[quadrant(o.impact, o.effort)].label}</Badge></div>{o.description && <p className="mt-1 text-[13px] text-muted">{o.description}</p>}</li>)}
            </ul>
          ) : <Empty title="Nenhuma ideia registrada" />}
        </Card>
      </div>
      <Card className="h-fit">
        <CardHeader title="Registrar ideia" />
        <div className="px-4 pb-5 pt-3 sm:px-5"><OpportunityForm competitors={R.competitors.map((c) => ({ slug: c.slug, name: c.name }))} /></div>
      </Card>
    </div>
  );
}
