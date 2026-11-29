import { Card, Empty, PageHeader } from "@/components/ui";
import { loadRadarLog } from "@/lib/radar/data";
import { fmtDateTime } from "@/lib/finance/dates";

export const metadata = { title: "Histórico" };
const ENTITY: Record<string, string> = { radar_competitors: "Concorrente", radar_features: "Funcionalidade", radar_support: "Recurso do concorrente", radar_findings: "Opinião", radar_sources: "Fonte", radar_ratings: "Nota", radar_opportunities: "Oportunidade" };
const ACTION: Record<string, string> = { insert: "criado", update: "alterado", delete: "excluído" };

export default async function Page() {
  const log = await loadRadarLog(200);
  return (
    <div>
      <PageHeader eyebrow="Innovai Radar" title="Histórico" subtitle="Últimas 200 alterações no Radar (inclui a carga inicial da pesquisa)." />
      <Card>
        {log.length ? <ul className="divide-y divide-line px-4 py-1 sm:px-5">{log.map((l) => <li key={l.id} className="flex flex-col gap-0.5 py-2.5 text-[13.5px] sm:flex-row sm:items-center sm:gap-3"><span className="w-36 shrink-0 text-[12px] text-faint">{fmtDateTime(l.at)}</span><span className="min-w-0 flex-1 truncate"><b className="font-medium">{ENTITY[l.entity] ?? l.entity}</b> {ACTION[l.action] ?? l.action}{l.entity_label && !/^[0-9a-f-]{36}$/.test(l.entity_label) ? <span className="text-muted">: {l.entity_label}</span> : null}</span><span className="text-[12px] text-faint">{l.actor ? "Administrador" : "Sistema (carga)"}</span></li>)}</ul> : <Empty title="Sem alterações" />}
      </Card>
    </div>
  );
}
