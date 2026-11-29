import Link from "next/link";
import { ArrowRight, Inbox, ListChecks, MessageCircle, Wand2 } from "lucide-react";
import { getWorkspace } from "@/lib/data/workspace";
import { loadLedger } from "@/lib/data/ledger";
import { loadInsights } from "@/lib/data/insights";
import { Card, CardHeader, Empty, PageHeader } from "@/components/ui";
import { InsightCard } from "@/components/insight-card";
import { CapturePanel } from "@/components/capture-panel";
import { inboxCounts, loadInbox, loadRules } from "@/lib/intelligence/data";
import { loadRefs } from "../refs";
import { IntelNav } from "./nav";
import { InboxItemRow } from "./inbox-ui";

export const metadata = { title: "Innovai Intelligence" };
const link = "inline-flex items-center gap-1 text-[13px] font-medium text-muted hover:text-fg";

export default async function IntelligenceHome({ params }: { params: Promise<{ ws: string }> }) {
  const { ws } = await params;
  const ctx = await getWorkspace(ws);
  const [refs, L, counts, recent, rules] = await Promise.all([loadRefs(ctx), loadLedger(ws), inboxCounts(ws), loadInbox(ws, { status: "abertos", limit: 5 }), loadRules(ws)]);
  const insights = await loadInsights(ctx, L);
  const names = new Map<string, string>([...refs.categories.map((c) => [c.id, c.name] as const), ...refs.accounts.map((a) => [a.id, a.name] as const), ...refs.cards.map((c) => [c.id, c.name] as const)]);
  const activeRules = rules.filter((r) => r.active);
  const learned = rules.reduce((t, r) => t + (r.hits ?? 0), 0);

  return (
    <>
      <PageHeader eyebrow="Innovai Intelligence" title="Sua vida financeira organizada com menos esforço" subtitle="Fotografe, envie, fale ou escreva. A Innovai interpreta, organiza e prepara o lançamento — você só confirma." />
      <IntelNav base={ctx.base} active="inicio" counts={{ caixa: counts.open }} />

      {ctx.canOperate ? (
        <Card className="mb-4 p-4 sm:p-5">
          <h2 className="mb-3 text-[15px] font-semibold">Adicionar informação financeira</h2>
          {refs.accounts.length ? <CapturePanel ws={ws} base={ctx.base} accounts={refs.accounts} canImport={ctx.canWrite} /> : <p className="text-[14px] text-muted">Cadastre uma conta em <Link href={`${ctx.base}/contas`} className="underline">Contas</Link> para começar.</p>}
          <p className="mt-3 text-[12px] text-faint">Nada é lançado sem a sua confirmação. Documentos ficam guardados na caixa de entrada até você revisar ou descartar.</p>
        </Card>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader title={<span className="inline-flex items-center gap-2"><Inbox size={17} className="text-lime" /> Caixa de entrada</span>}
            subtitle={counts.open ? `${counts.review} pronto${counts.review === 1 ? "" : "s"} para revisão${counts.error ? ` · ${counts.error} aguardando análise ou com erro` : ""}` : "Nada aguardando revisão"}
            action={<Link href={`${ctx.base}/inteligencia/caixa`} className={link}>Abrir <ArrowRight size={14} /></Link>} />
          {recent.length ? <ul className="mt-2 divide-y divide-line">{recent.map((it) => <InboxItemRow key={it.id} it={it} base={ctx.base} names={names} />)}</ul>
            : <Empty icon={<Inbox size={20} />} title="Caixa de entrada vazia" text="Envie a foto de uma nota, um comprovante Pix, um PDF ou escreva “gastei 50 no mercado”. A sugestão aparece aqui para revisão." />}
        </Card>

        <div className="space-y-4 lg:col-span-2">
          <Card>
            <CardHeader title={<span className="inline-flex items-center gap-2"><Wand2 size={17} className="text-lime" /> Regras inteligentes</span>} subtitle="A Innovai aprende com as suas correções" action={<Link href={`${ctx.base}/inteligencia/regras`} className={link}>Gerenciar <ArrowRight size={14} /></Link>} />
            <div className="grid grid-cols-2 gap-3 px-4 pb-4 pt-3 sm:px-5">
              <div className="rounded-xl bg-surface-2 p-3"><div className="num text-[22px] font-semibold">{activeRules.length}</div><div className="text-[12px] text-muted">regra{activeRules.length === 1 ? "" : "s"} ativa{activeRules.length === 1 ? "" : "s"}</div></div>
              <div className="rounded-xl bg-surface-2 p-3"><div className="num text-[22px] font-semibold">{learned}</div><div className="text-[12px] text-muted">sugestões aplicadas</div></div>
            </div>
            <p className="px-4 pb-4 text-[12.5px] text-faint sm:px-5">Ordem: suas regras → seu histórico neste ambiente → IA. Regras de um ambiente nunca valem em outro.</p>
          </Card>
          <Card>
            <CardHeader title={<span className="inline-flex items-center gap-2"><ListChecks size={17} className="text-lime" /> Insights financeiros</span>} subtitle="Calculados com os seus dados, sem estimativas escondidas" action={<Link href={`${ctx.base}/inteligencia/insights`} className={link}>Ver todos <ArrowRight size={14} /></Link>} />
            <div className="space-y-2 px-3 pb-3 pt-3 sm:px-4">
              {insights.length ? insights.slice(0, 3).map((i) => <InsightCard key={i.key} i={i} ws={ws} compact />) : <p className="px-1 pb-2 text-[13.5px] text-muted">Tudo em ordem por aqui. Novos insights aparecem conforme seus dados mudam.</p>}
            </div>
          </Card>
          <Link href={`${ctx.base}/inteligencia/insights?aba=assistente`} className="card flex items-center gap-3 p-4 transition hover:border-line-strong">
            <MessageCircle size={18} className="text-lime" /><div className="min-w-0 flex-1"><div className="text-[14px] font-medium">Assistente financeiro</div><div className="text-[12.5px] text-muted">Pergunte sobre gastos, contas, caixa e metas</div></div><ArrowRight size={16} className="text-faint" />
          </Link>
        </div>
      </div>
    </>
  );
}
