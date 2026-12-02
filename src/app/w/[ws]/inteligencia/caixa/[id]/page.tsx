import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FileText, Info } from "lucide-react";
import { getWorkspace } from "@/lib/data/workspace";
import { createClient } from "@/lib/supabase/server";
import { Card, Notice, PageHeader } from "@/components/ui";
import { loadInboxItem } from "@/lib/intelligence/data";
import { categorize, loadLearning, loadReconciliation } from "@/lib/intelligence/server";
import { CLASS_LABEL, KIND_LABEL, isStatement } from "@/lib/intelligence/types";
import { fmtDate } from "@/lib/finance/dates";
import { formatCnpj } from "@/lib/fiscal";
import { loadRefs } from "../../../refs";
import { StatusChip, fmtWhen } from "../../inbox-ui";
import { ConfirmedOffer, ItemActions, ReviewForm, StatementReview } from "./client";
import { cleanCnpj, merchantKey, ruleMatches, ruleOffer, type CategoryRule } from "@/lib/intelligence/categorize";
import type { RuleOfferData } from "@/app/actions/transactions";

export const metadata = { title: "Revisar item" };

/** Miniatura do original (URL assinada e privada: não passa pelo otimizador do next/image). */
function Thumb({ id, alt }: { id: string; alt: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`/api/documentos/${id}`} alt={alt} className="h-40 w-full object-contain" />;
}
const ENGINE: Record<string, string> = { claude: "lido pela IA", local: "interpretado localmente (sem custo)", parser: "lido automaticamente (sem IA)", cache: "leitura reaproveitada (sem custo)" };

export default async function ReviewPage({ params }: { params: Promise<{ ws: string; id: string }> }) {
  const { ws, id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const ctx = await getWorkspace(ws);
  const [loaded, refs] = await Promise.all([loadInboxItem(ws, id), loadRefs(ctx)]);
  if (!loaded) notFound();
  const { item: it, attachments } = loaded;
  const open = ["ready", "pending", "error", "processing"].includes(it.status);
  const back = <Link href={`${ctx.base}/inteligencia/caixa`} className="btn-ghost btn-sm -ml-2 mb-2"><ArrowLeft size={15} /> Caixa de entrada</Link>;
  const meta = (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px] text-faint">
      <StatusChip s={it.status} /><span>{KIND_LABEL[it.kind]}</span><span>· recebido {fmtWhen(it.received_at)}</span>{it.engine && <span>· {ENGINE[it.engine] ?? it.engine}</span>}
    </div>
  );

  // ---------- Extrato: conciliação ----------
  if (isStatement(it.suggestion)) {
    const st = it.suggestion;
    const sb = await createClient();
    const [rows, L] = await Promise.all([loadReconciliation(ws, st, sb), loadLearning(sb, ws)]);
    const suggestions = Object.fromEntries(rows.map((r) => [r.id, r.decision === "create" ? categorize(L, { text: r.description, type: r.amount > 0 ? "income" : "expense" }).categoryId : null]));
    const acc = refs.accounts.find((a) => a.id === st.accountId)?.name ?? "conta";
    return (
      <>
        {back}
        <PageHeader title="Conciliar extrato" subtitle={<>{st.fileName} · {acc}{st.period ? ` · ${fmtDate(st.period.from)} a ${fmtDate(st.period.to)}` : ""} · {st.format.toUpperCase()}</>} />
        <div className="mb-4 space-y-3">{meta}
          {st.skipped > 0 && <Notice tone="warn">{st.skipped} linha(s) do arquivo não puderam ser lidas (data ou valor inválido) e não aparecem abaixo.</Notice>}
          {it.status === "confirmed" && <Notice tone="lime">Extrato conciliado em {fmtWhen(it.confirmed_at!)}: {it.confirmed_count ?? 0} lançamento(s) criados ou baixados. Reenviar o mesmo arquivo não duplica nada.</Notice>}
        </div>
        <Card className="p-3 sm:p-5">
          <StatementReview ws={ws} id={id} rows={rows} refs={refs} suggestions={suggestions} accountId={st.accountId} done={!open || !ctx.canWrite} />
        </Card>
        {open && <div className="mt-4"><ItemActions ws={ws} id={id} canRetry={false} base={ctx.base} /></div>}
      </>
    );
  }

  // ---------- Documento / texto / áudio ----------
  const d = it.suggestion;
  const doc = d?.doc ?? null;
  const sb = await createClient();
  // Recém-confirmado: se o usuário corrigiu a categoria sugerida, pergunta se deve manter a preferência (nunca cria sozinho)
  let offer: RuleOfferData | null = null;
  const recent = it.status === "confirmed" && it.confirmed_at && Date.now() - Date.parse(it.confirmed_at) < 15 * 60_000;
  if (recent && d && it.transaction_id && ctx.canWrite && d.category?.source && (d.ruleText || d.ruleCnpj)) {
    const { data: tx } = await sb.from("transactions").select("category_id, type").eq("id", it.transaction_id).maybeSingle();
    if (tx?.category_id && (tx.type === "income" || tx.type === "expense")) {
      const { data: rules } = await sb.from("category_rules").select("id, match_field, pattern, tx_type, category_id, active").eq("workspace_id", ws).eq("active", true).eq("tx_type", tx.type);
      const has = (rules ?? []).some((r) => ruleMatches(r as CategoryRule, { key: merchantKey(d.ruleText), cnpj: cleanCnpj(d.ruleCnpj) }));
      const o = ruleOffer({ text: d.ruleText, cnpj: d.ruleCnpj, chosenCategoryId: tx.category_id, suggestedCategoryId: d.categoryId, suggestedSource: d.category.source, historyCount: d.category.historyCount, lowConfidence: !!(d.low.includes("description") || doc?.low.includes("description")), hasMatchingRule: has });
      const name = refs.categories.find((c) => c.id === tx.category_id)?.name;
      if (o && name) offer = { ...o, label: (d.ruleText || formatCnpj(cleanCnpj(d.ruleCnpj))).slice(0, 80), categoryId: tx.category_id, categoryName: name, type: tx.type };
    }
  }
  const { data: next } = it.status === "confirmed" ? await sb.from("inbox_items").select("id").eq("workspace_id", ws).eq("status", "ready").neq("id", id).order("received_at").limit(1) : { data: null };
  const catName = d?.categoryId ? refs.categories.find((c) => c.id === d.categoryId)?.name : null;
  return (
    <>
      {back}
      <PageHeader title={it.status === "confirmed" ? "Item confirmado" : it.status === "discarded" ? "Item descartado" : "Revisar e confirmar"} subtitle={it.title ?? it.input_text ?? undefined} />
      <div className="grid gap-4 lg:grid-cols-5">
        <div className="space-y-4 lg:col-span-2">
          <Card className="p-4 sm:p-5">
            <div className="mb-3">{meta}</div>
            <h2 className="mb-2 text-[13px] font-medium text-muted">Original</h2>
            {it.input_text && <blockquote className="rounded-xl border-l-2 border-lime/60 bg-surface-2 px-3 py-2 text-[14px]">“{it.input_text}”</blockquote>}
            {attachments.length > 0 && (
              <div className="grid grid-cols-2 gap-2">
                {attachments.map((a) => a.mime_type?.startsWith("image/") && a.mime_type !== "image/heic"
                  ? <a key={a.id} href={`/api/documentos/${a.id}`} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-xl border border-line bg-surface-2"><Thumb id={a.id} alt={a.file_name} /></a>
                  : <a key={a.id} href={`/api/documentos/${a.id}`} target="_blank" rel="noreferrer" className="flex h-20 items-center gap-2 rounded-xl border border-line bg-surface-2 px-3 text-[13px]"><FileText size={18} className="shrink-0 text-lime" /><span className="truncate">{a.file_name}</span></a>)}
              </div>
            )}
            {!it.input_text && !attachments.length && <p className="text-[13px] text-faint">O original não está mais disponível.</p>}
            {d && (
              <dl className="mt-4 space-y-1.5 text-[13px]">
                <div className="flex justify-between gap-3"><dt className="text-muted">Identificado como</dt><dd className="text-right font-medium">{CLASS_LABEL[d.classification]}</dd></div>
                {doc?.merchant && <div className="flex justify-between gap-3"><dt className="text-muted">Estabelecimento</dt><dd className="min-w-0 truncate text-right">{doc.merchant}</dd></div>}
                {doc?.cnpj && <div className="flex justify-between gap-3"><dt className="text-muted">CNPJ</dt><dd className="num text-right">{formatCnpj(doc.cnpj)} ✓</dd></div>}
                {doc?.number && <div className="flex justify-between gap-3"><dt className="text-muted">Nota</dt><dd className="text-right">nº {doc.number}{doc.series ? ` série ${doc.series}` : ""}</dd></div>}
                {doc?.accessKey && <div className="flex justify-between gap-3"><dt className="text-muted">Chave de acesso</dt><dd className="text-right text-lime">válida ✓</dd></div>}
                {(doc?.payer || doc?.payee) && <div className="flex justify-between gap-3"><dt className="text-muted">Pagador → recebedor</dt><dd className="min-w-0 text-right">{doc.payer ?? "?"} → {doc.payee ?? "?"}</dd></div>}
                {catName && <div className="flex justify-between gap-3"><dt className="text-muted">Categoria sugerida</dt><dd className="text-right">{catName}</dd></div>}
                {d.category?.reason && <p className="pt-1 text-[12px] text-faint">{d.category.reason}</p>}
                {doc && doc.items.length > 0 && (
                  <details className="pt-1"><summary className="cursor-pointer text-muted">{doc.items.length} ite{doc.items.length > 1 ? "ns" : "m"} lido{doc.items.length > 1 ? "s" : ""}</summary>
                    <ul className="mt-1 max-h-48 space-y-0.5 overflow-y-auto">{doc.items.map((x, i) => <li key={i} className="flex justify-between gap-3"><span className="min-w-0 truncate">{x.quantity && x.quantity !== 1 ? `${x.quantity}× ` : ""}{x.description}</span>{x.totalCents ? <span className="num shrink-0 text-muted">{(x.totalCents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</span> : null}</li>)}</ul>
                  </details>
                )}
              </dl>
            )}
            {d?.warnings?.length ? <ul className="mt-3 space-y-0.5 text-[12.5px] text-warn">{d.warnings.map((w) => <li key={w}>• {w}</li>)}</ul> : null}
            {it.error && <p className="mt-3 text-[12.5px] text-neg">{it.error}</p>}
          </Card>
          {open && <ItemActions ws={ws} id={id} canRetry={it.kind === "document" && it.status !== "ready" && attachments.length > 0} base={ctx.base} />}
        </div>

        <Card className="p-4 sm:p-5 lg:col-span-3">
          {it.status === "confirmed" ? (
            <div className="space-y-3 text-[14px]">
              <Notice tone="lime">Confirmado em {fmtWhen(it.confirmed_at!)}{it.confirmed_count === 0 ? " — documento anexado a um lançamento que já existia. Nada novo foi lançado." : it.kind === "document" ? ". O documento ficou anexado ao lançamento." : "."}</Notice>
              {offer && <ConfirmedOffer ws={ws} offer={offer} />}
              <div className="flex flex-wrap gap-2">
                {next?.[0] && <Link href={`${ctx.base}/inteligencia/caixa/${next[0].id}`} className="btn-primary">Próximo item para revisar</Link>}
                <Link href={`${ctx.base}/inteligencia/caixa`} className="btn-secondary">Caixa de entrada</Link>
                <Link href={`${ctx.base}/movimentacoes${it.title ? `?q=${encodeURIComponent(it.title.slice(0, 40))}` : ""}`} className="btn-ghost">Ver em Movimentações</Link>
              </div>
            </div>
          ) : it.status === "discarded" ? (
            <Notice>Este item foi descartado. Nenhum lançamento foi criado.</Notice>
          ) : !ctx.canOperate ? (
            <Notice>Seu perfil neste ambiente é somente leitura.</Notice>
          ) : (
            <>
              {d?.classification === "existing" && <div className="mb-4"><Notice tone="warn"><Info size={14} className="mr-1 inline" /> Parece o comprovante de um lançamento que já existe. Se for, use “É este: só anexar” para não lançar duas vezes.</Notice></div>}
              {d?.classification === "none" && <div className="mb-4"><Notice tone="warn">Este arquivo não parece representar uma movimentação financeira. Confira antes de lançar ou descarte.</Notice></div>}
              {it.status === "pending" && <div className="mb-4"><Notice>Aguardando análise: a leitura automática não foi feita (limite diário ou indisponibilidade). Preencha os dados abaixo ou use “Ler novamente” mais tarde.</Notice></div>}
              {d ? <ReviewForm key={it.processed_at ?? it.received_at} refs={refs} draft={d} inboxId={id} origin={it.kind === "statement" ? "document" : it.kind} /> : <p className="text-[14px] text-muted">Processando… atualize a página em instantes.</p>}
            </>
          )}
        </Card>
      </div>
    </>
  );
}
