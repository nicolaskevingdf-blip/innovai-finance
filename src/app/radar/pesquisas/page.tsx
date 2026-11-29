import { Plus } from "lucide-react";
import { Badge, Card, CardHeader, Empty, PageHeader, Tabs } from "@/components/ui";
import { Sheet } from "@/components/client";
import { loadRadar } from "@/lib/radar/data";
import { SOURCE_KIND_LABEL } from "@/lib/radar/model";
import { FindingForm, ImportResearchButton, SourceForm } from "../forms";
import { RESEARCH } from "@/lib/radar/research";
import { EvidenceTag, SourceLink, fmtDay } from "../ui";

export const metadata = { title: "Pesquisas e fontes" };

export default async function Page({ searchParams }: { searchParams: Promise<{ k?: string }> }) {
  const sp = await searchParams;
  const R = await loadRadar();
  const names = new Map(R.competitors.map((c) => [c.id, c.name]));
  const comps = R.competitors.map((c) => ({ id: c.id, name: c.name }));
  const kind = Object.keys(SOURCE_KIND_LABEL).includes(sp.k ?? "") ? sp.k! : "";
  const sources = R.sources.filter((s) => !kind || s.kind === kind);
  const byDate = [...new Set(sources.map((s) => s.accessed_at))].sort().reverse();
  return (
    <div className="space-y-5">
      <PageHeader eyebrow="Innovai Radar" title="Pesquisas e fontes" subtitle={`${R.sources.length} fontes e ${R.findings.length} opiniões registradas, com data de acesso.`}
        actions={<>
          <Sheet title="Registrar fonte" trigger={<button className="btn-primary btn-sm"><Plus size={16} /> Fonte</button>}><SourceForm competitors={comps} /></Sheet>
          <Sheet title="Registrar opinião de usuário" trigger={<button className="btn-secondary btn-sm"><Plus size={16} /> Opinião</button>}><FindingForm competitors={comps} /></Sheet>
          <ImportResearchButton label={`Reimportar pesquisa de ${RESEARCH.researched_at.split("-").reverse().join("/")}`} />
        </>} />
      <Tabs active={kind} items={[{ key: "", label: "Todas", href: "/radar/pesquisas" }, ...Object.entries(SOURCE_KIND_LABEL).map(([k, v]) => ({ key: k, label: v, href: `/radar/pesquisas?k=${k}` }))]} />
      {byDate.length ? byDate.map((d) => (
        <Card key={d}>
          <CardHeader title={`Pesquisa de ${fmtDay(d)}`} subtitle={`${sources.filter((s) => s.accessed_at === d).length} fontes`} />
          <ul className="divide-y divide-line px-4 pb-2 sm:px-5">
            {sources.filter((s) => s.accessed_at === d).map((s) => (
              <li key={s.id} className="flex flex-col gap-0.5 py-2.5 sm:flex-row sm:items-center sm:gap-3">
                <span className="w-36 shrink-0 truncate text-[12.5px] font-medium">{s.competitor_id ? names.get(s.competitor_id) : "Mercado"}</span>
                <span className="min-w-0 flex-1"><SourceLink url={s.url} label={s.title ?? undefined} />{s.note && <span className="block text-[11.5px] text-faint">{s.note}</span>}</span>
                <Badge>{SOURCE_KIND_LABEL[s.kind]}</Badge>
              </li>
            ))}
          </ul>
        </Card>
      )) : <Card><Empty title="Nenhuma fonte com esse filtro" /></Card>}
      <Card>
        <CardHeader title="Opiniões de usuários" subtitle="Reclamações e elogios com a fonte" />
        {R.findings.length ? <ul className="divide-y divide-line px-4 pb-2 sm:px-5">{R.findings.map((f) => <li key={f.id} className="py-3 text-[13.5px]"><Badge tone={f.kind === "complaint" ? "warn" : "lime"}>{f.kind === "complaint" ? "Reclamação" : "Elogio"}</Badge> <b className="font-medium">{f.competitor_id ? names.get(f.competitor_id) : "Mercado"}</b>: {f.text}<div className="mt-1 flex flex-wrap items-center gap-2"><EvidenceTag evidence={f.evidence} /><SourceLink url={f.source_url} /><span className="text-[11.5px] text-faint">{fmtDay(f.found_at)}</span></div></li>)}</ul> : <Empty title="Nenhuma opinião registrada" />}
      </Card>
    </div>
  );
}
