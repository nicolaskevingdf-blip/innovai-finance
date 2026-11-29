import { Card, CardHeader, PageHeader, Tabs } from "@/components/ui";
import { Sheet } from "@/components/client";
import { loadRadar } from "@/lib/radar/data";
import { GROUP_LABEL, GROUPS, offers } from "@/lib/radar/model";
import { InnovaiStatusForm } from "../forms";
import { StatusChip } from "../ui";

export const metadata = { title: "Funcionalidades" };

export default async function Page({ searchParams }: { searchParams: Promise<{ g?: string; f?: string }> }) {
  const sp = await searchParams;
  const R = await loadRadar();
  const group = GROUPS.includes(sp.g ?? "") ? sp.g! : "";
  const filter = ["gap", "yes"].includes(sp.f ?? "") ? sp.f! : "";
  const offered = (fid: string) => R.support.filter((s) => s.feature_id === fid && offers(s.status));
  const names = new Map(R.competitors.map((c) => [c.id, c.name]));
  const feats = R.features.filter((f) => !group || f.grp === group).filter((f) => filter === "gap" ? f.innovai !== "yes" && offered(f.id).length > 0 : filter === "yes" ? f.innovai === "yes" : true);
  const href = (o: Record<string, string>) => { const p = new URLSearchParams({ ...(group && { g: group }), ...(filter && { f: filter }), ...o }); [...p.entries()].forEach(([k, v]) => { if (!v) p.delete(k); }); return `/radar/funcionalidades${p.size ? `?${p}` : ""}`; };

  return (
    <div>
      <PageHeader eyebrow="Innovai Radar" title="Funcionalidades" subtitle="O que a Innovai tem e quem no mercado oferece cada recurso. Toque no status da Innovai para atualizar." />
      <Tabs active={filter} items={[{ key: "", label: "Todas", href: href({ f: "" }) }, { key: "gap", label: "Lacunas da Innovai", href: href({ f: "gap" }) }, { key: "yes", label: "A Innovai já tem", href: href({ f: "yes" }) }]} />
      <Tabs active={group} items={[{ key: "", label: "Todos os grupos", href: href({ g: "" }) }, ...GROUPS.map((g) => ({ key: g, label: GROUP_LABEL[g], href: href({ g }) }))]} />
      {GROUPS.filter((g) => feats.some((f) => f.grp === g)).map((g) => (
        <Card key={g} className="mb-4">
          <CardHeader title={GROUP_LABEL[g]} />
          <ul className="divide-y divide-line px-4 pb-2 sm:px-5">
            {feats.filter((f) => f.grp === g).map((f) => {
              const o = offered(f.id);
              return (
                <li key={f.id} className="flex items-start gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="text-[14px] font-medium">{f.name}</div>
                    {f.innovai_note && <div className="text-[12px] text-faint">Innovai: {f.innovai_note}</div>}
                    <div className="mt-1 text-[12px] text-muted">{o.length ? <>Oferecido por {o.length}: {o.map((s) => names.get(s.competitor_id)).join(", ")}</> : "Nenhum concorrente com evidência registrada"}</div>
                  </div>
                  <Sheet title={`Innovai · ${f.name}`} trigger={<button aria-label="Editar status da Innovai" className="shrink-0"><StatusChip status={f.innovai} /></button>}><InnovaiStatusForm feature={f} /></Sheet>
                </li>
              );
            })}
          </ul>
        </Card>
      ))}
    </div>
  );
}
