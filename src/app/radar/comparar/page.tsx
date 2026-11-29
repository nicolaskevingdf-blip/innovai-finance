import { Card, Empty, Notice, PageHeader, Tabs } from "@/components/ui";
import { loadRadar } from "@/lib/radar/data";
import { GROUP_LABEL, GROUPS, STATUS_LABEL, type SupportStatus } from "@/lib/radar/model";
import { StatusChip } from "../ui";

export const metadata = { title: "Comparação" };
const MAX = 5;

export default async function Page({ searchParams }: { searchParams: Promise<{ c?: string | string[]; g?: string; dif?: string }> }) {
  const sp = await searchParams;
  const R = await loadRadar();
  const asked = (Array.isArray(sp.c) ? sp.c : sp.c ? sp.c.split(",") : []).filter((s) => R.competitors.some((c) => c.slug === s));
  const fallback = R.competitors.filter((c) => c.favorite).map((c) => c.slug);
  const picked = (asked.length ? asked : fallback.length ? fallback : ["mobills", "organizze", "monarch", "conta-azul"]).slice(0, MAX);
  const cols = picked.map((s) => R.competitors.find((c) => c.slug === s)!).filter(Boolean);
  const group = GROUPS.includes(sp.g ?? "") ? sp.g! : "";
  const onlyDiff = sp.dif === "1";
  const st = (cid: string, fid: string): SupportStatus => R.support.find((s) => s.competitor_id === cid && s.feature_id === fid)?.status ?? "unconfirmed";
  const innovai = (v: string): SupportStatus => (v === "yes" ? "yes" : v === "partial" ? "partial" : "no");
  const rows = R.features
    .filter((f) => !group || f.grp === group)
    .map((f) => ({ f, me: innovai(f.innovai), them: cols.map((c) => st(c.id, f.id)) }))
    .filter((r) => !onlyDiff || r.them.some((s) => (s === "yes" || s === "premium") !== (r.me === "yes")));
  const qs = (o: Record<string, string>) => { const p = new URLSearchParams(); picked.forEach((s) => p.append("c", s)); if (group) p.set("g", group); if (onlyDiff) p.set("dif", "1"); Object.entries(o).forEach(([k, v]) => (v ? p.set(k, v) : p.delete(k))); return `/radar/comparar?${p}`; };

  return (
    <div>
      <PageHeader eyebrow="Innovai Radar" title="Comparação" subtitle="Innovai lado a lado com até 5 concorrentes. Sem fonte registrada, o item aparece como “Não confirmado”." />

      <form action="/radar/comparar" className="card mb-4 p-4">
        <div className="eyebrow mb-2">Comparar com (até {MAX})</div>
        <div className="flex flex-wrap gap-1.5">
          {R.competitors.map((c) => <label key={c.slug} className="chip h-9 cursor-pointer px-3 text-[13px]"><input type="checkbox" name="c" value={c.slug} defaultChecked={picked.includes(c.slug)} className="sr-only" />{c.name}</label>)}
        </div>
        {group && <input type="hidden" name="g" value={group} />}
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-[13px] text-muted"><input type="checkbox" name="dif" value="1" defaultChecked={onlyDiff} className="size-4 accent-[var(--color-lime)]" /> Mostrar só diferenças</label>
          <button className="btn-primary btn-sm ml-auto">Comparar</button>
        </div>
      </form>

      <Tabs active={group} items={[{ key: "", label: "Todos", href: qs({ g: "" }) }, ...GROUPS.map((g) => ({ key: g, label: GROUP_LABEL[g], href: qs({ g }) }))]} />

      <div className="mb-3 flex flex-wrap gap-x-3 gap-y-1.5 text-[12px] text-muted">{(Object.keys(STATUS_LABEL) as SupportStatus[]).map((s) => <span key={s} className="inline-flex items-center gap-1.5"><StatusChip status={s} compact /> {STATUS_LABEL[s]}</span>)}</div>

      {!rows.length ? <Card><Empty title="Nenhum recurso com esse filtro" /></Card> : (
        <>
          {/* Celular: um cartão por recurso */}
          <div className="space-y-2.5 md:hidden">
            {rows.map(({ f, me, them }) => (
              <div key={f.id} className="card p-3.5">
                <div className="text-[14px] font-medium">{f.name}</div>
                <div className="text-[11.5px] text-faint">{GROUP_LABEL[f.grp]}</div>
                <ul className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-2">
                  <li className="flex items-center justify-between gap-2 rounded-lg bg-lime-soft/40 px-2 py-1.5"><span className="truncate text-[12.5px] font-semibold text-lime">Innovai</span><StatusChip status={me} compact /></li>
                  {cols.map((c, i) => <li key={c.id} className="flex items-center justify-between gap-2 px-2 py-1.5"><span className="truncate text-[12.5px] text-muted">{c.name}</span><StatusChip status={them[i]} compact /></li>)}
                </ul>
              </div>
            ))}
          </div>
          {/* Tablet e computador: tabela com primeira coluna fixa */}
          <Card className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[640px] border-collapse text-[13px]">
              <thead>
                <tr className="border-b border-line text-left">
                  <th className="sticky left-0 z-10 bg-surface px-4 py-3 font-medium text-muted">Recurso</th>
                  <th className="px-3 py-3 text-center font-semibold text-lime">Innovai</th>
                  {cols.map((c) => <th key={c.id} className="px-3 py-3 text-center font-medium"><a href={`/radar/concorrentes/${c.slug}`} className="hover:underline">{c.name}</a></th>)}
                </tr>
              </thead>
              <tbody>
                {rows.map(({ f, me, them }) => (
                  <tr key={f.id} className="border-b border-line last:border-0 hover:bg-surface-2">
                    <td className="sticky left-0 z-10 bg-surface px-4 py-2.5"><div>{f.name}</div>{!group && <div className="text-[11px] text-faint">{GROUP_LABEL[f.grp]}</div>}</td>
                    <td className="px-3 py-2.5 text-center"><StatusChip status={me} compact /></td>
                    {them.map((s, i) => <td key={cols[i].id} className="px-3 py-2.5 text-center"><StatusChip status={s} compact /></td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </>
      )}
      <div className="mt-4"><Notice>“Não confirmado” não significa que o concorrente não tem o recurso: significa que não encontramos evidência. Abra a ficha do concorrente para registrar a fonte.</Notice></div>
    </div>
  );
}
