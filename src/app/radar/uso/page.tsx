import { Card, CardHeader, Notice, PageHeader } from "@/components/ui";
import { createClient } from "@/lib/supabase/server";
import { requireRadarAdmin } from "@/lib/radar/data";
import clsx from "clsx";
import { BarRow, Kpi, fmtDay } from "../ui";

export const metadata = { title: "Uso do app" };
export const dynamic = "force-dynamic";

type Day = { day: string; signups: number; active: number; entries: number };
type M = {
  days: number;
  totals: { users: number; confirmed: number; onboarded: number; tutorial: number; with_entries: number; new_7d: number; new_period: number; first_signup: string | null };
  active: { d1: number; d7: number; d30: number; entries_7d: number; entries_30d: number };
  workspaces: { personal: number; business: number; shared: number; total: number };
  by_day: Day[];
  people: Person[];
};
type Person = { name: string; signed_up: string; confirmed: boolean; onboarded: boolean; tutorial: boolean; entries: number; last_entry: string | null };

const brDay = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }) : "—");
const Step = ({ ok, label }: { ok: boolean; label: string }) => (
  <span className={clsx("rounded-md border px-1.5 py-0.5 text-[11.5px] font-medium", ok ? "border-lime/40 bg-lime-soft text-lime" : "border-dashed border-line-strong text-faint")}>{ok ? "✓ " : ""}{label}</span>
);

const pct = (n: number, of: number) => (of ? `${Math.round((n / of) * 100)}%` : "—");

/** Uso da plataforma (somente admin). Mostra contagens e o nome de quem se cadastrou; nunca e-mail ou valores. */
export default async function UsoPage({ searchParams }: { searchParams: Promise<{ dias?: string }> }) {
  await requireRadarAdmin();
  const days = Math.min(Math.max(Number((await searchParams).dias) || 30, 1), 365);
  const sb = await createClient();
  const { data, error } = await sb.rpc("admin_usage_metrics", { p_days: days });
  if (error || !data) return <><PageHeader eyebrow="Innovai Radar" title="Uso do app" /><Notice tone="warn">Não foi possível carregar as métricas.</Notice></>;
  const m = data as M;
  const t = m.totals;
  const funnel = [
    { label: "Cadastrados", n: t.users },
    { label: "E-mail confirmado", n: t.confirmed },
    { label: "Concluíram o onboarding", n: t.onboarded },
    { label: "Assistiram ao tutorial", n: t.tutorial },
    { label: "Fizeram ao menos 1 lançamento", n: t.with_entries },
    { label: "Ativos nos últimos 7 dias", n: m.active.d7 },
  ];
  const maxDay = Math.max(1, ...m.by_day.map((d) => Math.max(d.signups, d.active)));
  const rows = [...m.by_day].reverse();
  return (
    <div className="space-y-5">
      <PageHeader eyebrow="Innovai Radar · operação" title="Uso do app"
        subtitle={<>Quantas pessoas se cadastraram e quantas usam de verdade. &ldquo;Ativo&rdquo; = fez algum lançamento no período. Sem e-mails nem valores financeiros.</>}
        actions={[7, 30, 90].map((d) => <a key={d} href={`?dias=${d}`} data-active={d === days} className="chip">{d} dias</a>)} />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Kpi label="Pessoas cadastradas" value={t.users} hint={t.first_signup ? `desde ${fmtDay(t.first_signup.slice(0, 10))}` : undefined} />
        <Kpi label="Novos (7 dias)" value={t.new_7d} hint={`${t.new_period} em ${m.days} dias`} />
        <Kpi label="Ativos hoje (24 h)" value={m.active.d1} tone="lime" />
        <Kpi label="Ativos (7 dias)" value={m.active.d7} hint={`${pct(m.active.d7, t.users)} dos cadastrados`} tone="lime" />
        <Kpi label="Ativos (30 dias)" value={m.active.d30} hint={`${m.active.entries_30d} lançamentos`} />
        <Kpi label="Assistiram ao tutorial" value={t.tutorial} hint={pct(t.tutorial, t.users)} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Funil de ativação" subtitle="Do cadastro ao uso contínuo" />
          <ul className="px-4 pb-3 sm:px-5">
            {funnel.map((f) => <BarRow key={f.label} label={f.label} value={f.n} max={t.users} right={<>{f.n} <span className="text-faint">· {pct(f.n, t.users)}</span></>} />)}
          </ul>
        </Card>
        <Card>
          <CardHeader title="Espaços criados" subtitle={`${m.workspaces.total} no total`} />
          <ul className="px-4 pb-3 sm:px-5">
            <BarRow label="Pessoal" value={m.workspaces.personal} max={m.workspaces.total} />
            <BarRow label="Empresa" value={m.workspaces.business} max={m.workspaces.total} tone="info" />
            {m.workspaces.shared > 0 && <BarRow label="Compartilhado" value={m.workspaces.shared} max={m.workspaces.total} tone="warn" />}
          </ul>
          <div className="border-t border-line px-4 py-3 text-[13px] text-muted sm:px-5">Lançamentos feitos nos últimos 7 dias: <b className="text-fg">{m.active.entries_7d}</b></div>
        </Card>
      </div>
      <Card>
        <CardHeader title="Quem se cadastrou" subtitle={`${m.people.length} pessoa(s), mais recentes primeiro. Só o nome — sem e-mail nem valores.`} />
        <ul className="divide-y divide-line px-4 pb-2 sm:px-5">
          {m.people.map((p, i) => {
            const active7 = !!p.last_entry && Date.now() - new Date(p.last_entry).getTime() < 7 * 864e5;
            return (
              <li key={i} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 truncate font-medium">{p.name}{active7 && <span className="rounded-md bg-lime-soft px-1.5 py-0.5 text-[11px] text-lime">ativo</span>}</div>
                  <div className="text-[12px] text-faint">Cadastro em {brDay(p.signed_up)} · {p.entries} lançamento(s){p.last_entry ? ` · último em ${brDay(p.last_entry)}` : ""}</div>
                </div>
                <div className="flex flex-wrap gap-1.5"><Step ok={p.confirmed} label="E-mail" /><Step ok={p.onboarded} label="Onboarding" /><Step ok={p.tutorial} label="Tutorial" /><Step ok={p.entries > 0} label="1º lançamento" /></div>
              </li>
            );
          })}
          {!m.people.length && <li className="py-4 text-center text-muted">Ninguém se cadastrou ainda.</li>}
        </ul>
      </Card>
      <Card>
        <CardHeader title="Por dia" subtitle={`Últimos ${m.days} dias · cadastros e pessoas que lançaram algo`} />
        <div className="flex h-28 items-end gap-[2px] px-4 sm:px-5" aria-hidden>
          {m.by_day.map((d) => (
            <div key={d.day} className="flex h-full flex-1 items-end gap-px" title={`${fmtDay(d.day)}: ${d.signups} cadastro(s), ${d.active} ativo(s)`}>
              <div className="flex-1 rounded-t-sm bg-info" style={{ height: `${(d.signups / maxDay) * 100}%`, minHeight: d.signups ? 3 : 0 }} />
              <div className="flex-1 rounded-t-sm bg-lime" style={{ height: `${(d.active / maxDay) * 100}%`, minHeight: d.active ? 3 : 0 }} />
            </div>
          ))}
        </div>
        <div className="flex gap-4 px-4 pt-2 text-[12px] text-muted sm:px-5"><span className="inline-flex items-center gap-1.5"><i className="size-2.5 rounded-sm bg-info" />Cadastros</span><span className="inline-flex items-center gap-1.5"><i className="size-2.5 rounded-sm bg-lime" />Pessoas ativas</span></div>
        <div className="max-h-[420px] overflow-auto px-4 pb-4 pt-2 sm:px-5">
          <table className="w-full text-[13px]"><thead className="sticky top-0 bg-surface"><tr className="text-left text-faint"><th className="py-2 font-medium">Dia</th><th className="font-medium">Cadastros</th><th className="font-medium">Ativos</th><th className="text-right font-medium">Lançam.</th></tr></thead>
            <tbody className="divide-y divide-line">{rows.map((d) => <tr key={d.day} className={d.signups || d.active ? "" : "text-faint"}><td className="py-2">{fmtDay(d.day)}</td><td className="num">{d.signups}</td><td className="num">{d.active}</td><td className="num text-right">{d.entries}</td></tr>)}</tbody></table>
        </div>
      </Card>
      <Notice>Inclui contas de teste e a sua própria. &ldquo;Ativo&rdquo; conta lançamentos criados no app (inclusive os confirmados pela Caixa de Entrada); apenas abrir o app não conta.</Notice>
    </div>
  );
}
