import Link from "next/link";
import { Plus, Search, Star } from "lucide-react";
import { Badge, Empty, PageHeader, Tabs } from "@/components/ui";
import { Sheet } from "@/components/client";
import { loadRadar } from "@/lib/radar/data";
import { SEGMENT_LABEL, offers } from "@/lib/radar/model";
import { toggleFavorite } from "@/app/actions/radar";
import { NewCompetitorForm } from "../forms";
import { fmtDay } from "../ui";

export const metadata = { title: "Concorrentes" };

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string; seg?: string; fav?: string }> }) {
  const sp = await searchParams;
  const R = await loadRadar();
  const q = (sp.q ?? "").trim().toLowerCase();
  const seg = ["personal", "business", "niche"].includes(sp.seg ?? "") ? sp.seg! : "";
  const list = R.competitors
    .filter((c) => !q || [c.name, c.summary, c.country, ...c.tags].join(" ").toLowerCase().includes(q))
    .filter((c) => !seg || c.segment === seg || (c.segment === "both" && seg !== "niche"))
    .filter((c) => sp.fav !== "1" || c.favorite)
    .sort((a, b) => Number(b.favorite) - Number(a.favorite) || a.name.localeCompare(b.name));
  const href = (o: Record<string, string>) => { const p = new URLSearchParams({ ...(q && { q }), ...(seg && { seg }), ...(sp.fav === "1" && { fav: "1" }), ...o }); [...p.entries()].forEach(([k, v]) => { if (!v) p.delete(k); }); const s = p.toString(); return s ? `/radar/concorrentes?${s}` : "/radar/concorrentes"; };
  const counts = (id: string) => ({ has: R.support.filter((s) => s.competitor_id === id && offers(s.status)).length, complaints: R.findings.filter((f) => f.competitor_id === id && f.kind === "complaint").length });

  return (
    <div>
      <PageHeader eyebrow="Innovai Radar" title="Concorrentes" subtitle={`${R.competitors.length} produtos analisados, brasileiros e internacionais.`}
        actions={<Sheet title="Novo concorrente" trigger={<button className="btn-primary btn-sm"><Plus size={16} /> Adicionar</button>}><NewCompetitorForm /></Sheet>} />
      <form className="mb-3 flex gap-2" action="/radar/concorrentes">
        {seg && <input type="hidden" name="seg" value={seg} />}
        <label className="relative flex-1"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-faint" /><input name="q" defaultValue={sp.q} placeholder="Buscar por nome, país, tag…" className="input pl-9" /></label>
        <button className="btn-secondary">Buscar</button>
      </form>
      <Tabs active={sp.fav === "1" ? "fav" : seg} items={[
        { key: "", label: "Todos", href: href({ seg: "", fav: "" }) }, { key: "personal", label: "Pessoais", href: href({ seg: "personal", fav: "" }) },
        { key: "business", label: "Empresariais", href: href({ seg: "business", fav: "" }) }, { key: "niche", label: "Nicho", href: href({ seg: "niche", fav: "" }) },
        { key: "fav", label: "★ Favoritos", href: href({ fav: "1", seg: "" }) },
      ]} />
      {list.length ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((c) => {
            const n = counts(c.id);
            return (
              <div key={c.id} className="card relative flex flex-col p-4 transition hover:border-line-strong">
                <div className="flex items-start gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-surface-3 font-display text-[15px] font-semibold text-lime">{c.name.slice(0, 2).toUpperCase()}</span>
                  <div className="min-w-0 flex-1">
                    <Link href={`/radar/concorrentes/${c.slug}`} className="block truncate text-[15px] font-semibold after:absolute after:inset-0">{c.name}</Link>
                    <div className="text-[12px] text-faint">{SEGMENT_LABEL[c.segment]} · {c.country ?? "País não confirmado"}</div>
                  </div>
                  <form action={toggleFavorite} className="relative z-10"><input type="hidden" name="id" value={c.id} /><button className="btn-ghost size-9 rounded-full p-0" aria-label={c.favorite ? "Remover dos favoritos" : "Favoritar"}><Star size={17} className={c.favorite ? "fill-lime text-lime" : "text-faint"} /></button></form>
                </div>
                {c.summary && <p className="mt-3 line-clamp-3 text-[13px] leading-relaxed text-muted">{c.summary}</p>}
                <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-3">
                  <Badge tone="lime">{n.has} recursos</Badge>
                  {n.complaints > 0 && <Badge tone="warn">{n.complaints} reclamaç{n.complaints > 1 ? "ões" : "ão"}</Badge>}
                  <span className="ml-auto text-[11.5px] text-faint">Pesquisa {fmtDay(c.researched_at)}</span>
                </div>
              </div>
            );
          })}
        </div>
      ) : <Empty title="Nenhum concorrente com esses filtros" />}
    </div>
  );
}
