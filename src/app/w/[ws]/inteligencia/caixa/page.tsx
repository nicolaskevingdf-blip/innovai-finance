import { Inbox, Search } from "lucide-react";
import { getWorkspace } from "@/lib/data/workspace";
import { Card, Empty, PageHeader, Tabs } from "@/components/ui";
import { Sheet } from "@/components/client";
import { CapturePanel } from "@/components/capture-panel";
import { inboxCounts, loadInbox } from "@/lib/intelligence/data";
import { loadRefs } from "../../refs";
import { IntelNav } from "../nav";
import { InboxItemRow } from "../inbox-ui";

export const metadata = { title: "Caixa de entrada" };
const STATUS = ["abertos", "confirmados", "descartados", "todos"] as const;

export default async function InboxPage({ params, searchParams }: { params: Promise<{ ws: string }>; searchParams: Promise<{ status?: string; tipo?: string; q?: string }> }) {
  const [{ ws }, sp] = await Promise.all([params, searchParams]);
  const ctx = await getWorkspace(ws);
  const status = (STATUS as readonly string[]).includes(sp.status ?? "") ? (sp.status as (typeof STATUS)[number]) : "abertos";
  const [refs, items, counts] = await Promise.all([loadRefs(ctx), loadInbox(ws, { status, kind: sp.tipo, q: sp.q }), inboxCounts(ws)]);
  const names = new Map<string, string>([...refs.categories.map((c) => [c.id, c.name] as const), ...refs.accounts.map((a) => [a.id, a.name] as const), ...refs.cards.map((c) => [c.id, c.name] as const)]);
  const qs = (o: Record<string, string | undefined>) => "?" + new URLSearchParams(Object.entries({ status, tipo: sp.tipo, q: sp.q, ...o }).filter(([, v]) => v) as [string, string][]).toString();

  return (
    <>
      <PageHeader eyebrow="Innovai Intelligence" title="Caixa de entrada" subtitle="Tudo o que você enviou. Um item recebido ainda não é um lançamento: ele só entra nas suas finanças quando você confirma."
        actions={ctx.canOperate && refs.accounts.length ? <Sheet title="Adicionar informação financeira" trigger={<button className="btn-primary"><Inbox size={17} /> Adicionar</button>}><CapturePanel ws={ws} base={ctx.base} accounts={refs.accounts} canImport={ctx.canWrite} /></Sheet> : undefined} />
      <IntelNav base={ctx.base} active="caixa" counts={{ caixa: counts.open }} />
      <Tabs active={status} items={[
        { key: "abertos", label: "Para revisar", href: qs({ status: "abertos" }), count: counts.open },
        { key: "confirmados", label: "Confirmados", href: qs({ status: "confirmados" }) },
        { key: "descartados", label: "Descartados", href: qs({ status: "descartados" }) },
        { key: "todos", label: "Todos", href: qs({ status: "todos" }) },
      ]} />
      <form className="mb-4 flex flex-col gap-2 sm:flex-row" role="search">
        <input type="hidden" name="status" value={status} />
        <label className="relative flex-1"><Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-faint" /><input name="q" defaultValue={sp.q ?? ""} placeholder="Buscar por estabelecimento ou mensagem" className="input pl-10" aria-label="Buscar" /></label>
        <div className="flex gap-2">
          <select name="tipo" defaultValue={sp.tipo ?? ""} className="input flex-1 sm:w-44" aria-label="Tipo"><option value="">Todos os tipos</option><option value="document">Documentos</option><option value="text">Textos</option><option value="voice">Áudios</option><option value="statement">Extratos</option></select>
          <button className="btn-secondary shrink-0">Filtrar</button>
        </div>
      </form>
      <Card>
        {items.length ? <ul className="divide-y divide-line">{items.map((it) => <InboxItemRow key={it.id} it={it} base={ctx.base} names={names} />)}</ul>
          : <Empty icon={<Inbox size={20} />} title={status === "abertos" ? "Nada para revisar" : "Nenhum item encontrado"} text={status === "abertos" ? "Quando você enviar uma nota, um comprovante, um extrato ou uma mensagem, a sugestão aparece aqui." : "Ajuste a busca ou os filtros."} />}
      </Card>
    </>
  );
}
