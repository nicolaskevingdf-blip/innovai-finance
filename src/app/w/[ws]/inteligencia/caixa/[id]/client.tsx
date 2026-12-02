"use client";
import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { Check, Loader2, Pencil, RotateCcw, Trash2 } from "lucide-react";
import { PAYMENT_METHODS } from "@/lib/templates";
import { TransactionForm, CategorySelect, type FormRefs } from "@/components/tx-form";
import { DuplicateList } from "@/components/duplicate-list";
import { ActionForm, Submit } from "@/components/client";
import { discardInboxItem, confirmStatement } from "@/app/actions/inbox";
import { retryDocument } from "@/app/actions/document-entry";
import { formatBRL } from "@/lib/finance/money";
import { fmtDate } from "@/lib/finance/dates";
import type { EntryDraft } from "@/lib/intelligence/types";
import type { RuleOfferData } from "@/app/actions/transactions";
import { RuleOffer } from "@/components/rule-offer";
import type { ReconciledLine } from "@/lib/intelligence/statement";

export function ReviewForm({ refs, draft, inboxId, origin }: { refs: FormRefs; draft: EntryDraft; inboxId: string; origin: "document" | "text" | "voice" }) {
  const router = useRouter();
  const box = useRef<HTMLDivElement>(null);
  const [attached, setAttached] = useState(false);
  // Leitura completa: mostra o resumo com "Lançar" e "Ajustar informações"; o formulário completo fica a um toque
  const complete = !draft.missing.length && !!draft.amountCents && (draft.classification === "expense" || draft.classification === "income" || draft.classification === "payment");
  const [editing, setEditing] = useState(!complete);
  const [busy, setBusy] = useState(false);
  if (attached) return <p role="status" className="rounded-xl border border-lime/25 bg-lime-soft px-3.5 py-2.5 text-[13.5px] text-lime">Documento anexado ao lançamento existente. Nada novo foi lançado.</p>;
  const cat = refs.categories.find((c) => c.id === draft.categoryId)?.name;
  const pay = PAYMENT_METHODS.find((p) => p.value === draft.paymentMethod)?.label;
  // mesma escolha que o formulário faz: cartão citado, senão conta citada, senão a primeira conta
  const card = draft.type === "expense" ? refs.cards.find((c) => c.id === draft.cardId) : undefined;
  const acc = refs.accounts.find((a) => a.id === draft.accountId) ?? refs.accounts[0];
  const from = card ? `Cartão ${card.name}` : acc ? `${draft.type === "income" ? "Entra em" : "Sai de"} ${acc.name}` : null;
  const launch = () => {
    const form = box.current?.querySelector("form");
    if (!form) { setEditing(true); return; }
    setBusy(true);
    form.requestSubmit();
  };
  return (
    <div className="space-y-4">
      {draft.duplicates.length > 0 && <DuplicateList ws={refs.ws} inboxId={inboxId} duplicates={draft.duplicates} onAttached={() => { setAttached(true); router.refresh(); }} />}
      {!editing && (
        <div className="space-y-3" data-testid="quick-launch">
          <div className="rounded-2xl border border-line bg-surface-2 p-4">
            <div className="text-[12.5px] text-muted">{draft.type === "income" ? "Receita" : "Despesa"}{draft.date ? ` em ${fmtDate(draft.date)}` : ""}</div>
            <div className={clsx("num mt-0.5 text-[26px] font-semibold", draft.type === "income" && "text-lime")}>{formatBRL(draft.amountCents ?? 0)}</div>
            <div className="mt-1 truncate text-[14px]">{draft.description}</div>
            <div className="mt-1.5 flex flex-wrap gap-1.5 text-[12px] text-muted">
              {draft.status === "pending" && <span className="rounded-md bg-warn-soft px-1.5 py-px text-warn">A pagar{draft.dueDate ? `, vence ${fmtDate(draft.dueDate)}` : ""}</span>}
              {from && <span className="rounded-md bg-surface-3 px-1.5 py-px">{from}</span>}
              {cat && <span className="rounded-md bg-surface-3 px-1.5 py-px">{cat}</span>}
              {pay && <span className="rounded-md bg-surface-3 px-1.5 py-px">{pay}</span>}
              {draft.installments && draft.installments > 1 && <span className="rounded-md bg-surface-3 px-1.5 py-px">{draft.installments}x</span>}
            </div>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <button type="button" onClick={launch} disabled={busy} className="btn-primary h-12">{busy ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />} Lançar</button>
            <button type="button" onClick={() => setEditing(true)} disabled={busy} className="btn-secondary h-12"><Pencil size={15} /> Ajustar informações</button>
          </div>
          <p className="text-[12px] text-faint">Para trocar conta, cartão, data, categoria ou valor, toque em “Ajustar informações”.</p>
        </div>
      )}
      <div ref={box} className={editing ? undefined : "hidden"}>
        <TransactionForm refs={refs} initial={draft} inboxId={inboxId} origin={origin} allowAI={false}
          onFail={() => { setBusy(false); setEditing(true); }}
          onSaved={() => window.location.replace(`${window.location.pathname}?confirmado=${Date.now()}`)} />
      </div>
    </div>
  );
}

export function ItemActions({ ws, id, canRetry, base }: { ws: string; id: string; canRetry: boolean; base: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState<"retry" | "discard" | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const retry = async () => {
    setBusy("retry"); setMsg(null);
    const r = await retryDocument(ws, id);
    setBusy(null);
    if (!r.ok) { setMsg(r.error ?? "Não foi possível ler de novo."); return; }
    if (r.notice) setMsg(r.notice);
    router.refresh();
  };
  const discard = async () => {
    if (!confirm("Descartar este item? O documento original será apagado. Nenhum lançamento é afetado.")) return;
    setBusy("discard");
    const r = await discardInboxItem(ws, id);
    setBusy(null);
    if (!r.ok) { setMsg(r.error ?? "Não foi possível descartar."); return; }
    router.push(`${base}/inteligencia/caixa`);
    router.refresh();
  };
  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {canRetry && <button type="button" onClick={retry} disabled={!!busy} className="btn-secondary btn-sm">{busy === "retry" ? <Loader2 size={14} className="animate-spin" /> : <RotateCcw size={14} />} Ler novamente</button>}
        <button type="button" onClick={discard} disabled={!!busy} className="btn-ghost btn-sm text-neg">{busy === "discard" ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />} Descartar</button>
      </div>
      {msg && <p className="mt-2 text-[12.5px] text-warn">{msg}</p>}
    </div>
  );
}

const STATUS: Record<ReconciledLine["status"], { l: string; c: string }> = {
  new: { l: "Nova", c: "bg-lime-soft text-lime" },
  existing: { l: "Já existe", c: "bg-surface-3 text-muted" },
  pending_match: { l: "Conta em aberto", c: "bg-info-soft text-info" },
  imported: { l: "Já importada", c: "bg-surface-3 text-faint" },
  date_diff: { l: "Divergência de data", c: "bg-warn-soft text-warn" },
  amount_diff: { l: "Divergência de valor", c: "bg-warn-soft text-warn" },
  possible_dup: { l: "Possível duplicidade", c: "bg-warn-soft text-warn" },
};
type Action = "create" | "link" | "settle" | "transfer" | "skip";
const ACTION_LABEL: Record<Action, string> = { create: "Lançar como nova", link: "Já registrada (conferir)", settle: "Dar baixa na conta em aberto", transfer: "Transferência entre contas", skip: "Ignorar" };

/** Conciliação: o usuário decide linha a linha. O servidor revalida tudo antes de gravar. */
export function StatementReview({ ws, id, rows, refs, suggestions, accountId, done }: { ws: string; id: string; rows: ReconciledLine[]; refs: FormRefs; suggestions: Record<string, string | null>; accountId: string; done: boolean }) {
  const [filter, setFilter] = useState<"todas" | "novas" | "conferir">("todas");
  const [dec, setDec] = useState<Record<string, { action: Action; category_id: string | null; to_account_id: string | null }>>(() =>
    Object.fromEntries(rows.map((r) => [r.id, { action: r.decision as Action, category_id: suggestions[r.id] ?? null, to_account_id: null }])));
  const others = refs.accounts.filter((a) => a.id !== accountId);
  const shown = useMemo(() => rows.filter((r) => filter === "todas" || (filter === "novas" ? r.status === "new" : ["date_diff", "amount_diff", "possible_dup", "pending_match"].includes(r.status))), [rows, filter]);
  const count = (a: Action) => rows.filter((r) => dec[r.id]?.action === a).length;
  const set = (rid: string, patch: Partial<(typeof dec)[string]>) => setDec((d) => ({ ...d, [rid]: { ...d[rid], ...patch } }));
  const options = (r: ReconciledLine): Action[] => {
    if (r.status === "imported") return ["skip"];
    const o: Action[] = ["create"];
    if (r.matchId && r.status !== "pending_match") o.unshift("link");
    if (r.status === "pending_match") o.unshift("settle");
    if (others.length) o.push("transfer");
    o.push("skip");
    return o;
  };
  const payload = JSON.stringify(rows.map((r) => ({ line: r.id, ...dec[r.id] })));

  return (
    <div>
      {!done && <div className="mb-3 grid grid-cols-2 gap-2 text-[12.5px] sm:grid-cols-4">
        {[["Novas a lançar", count("create") + count("transfer")], ["Já registradas", count("link")], ["Baixas", count("settle")], ["Ignoradas", count("skip")]].map(([l, n]) => (
          <div key={l as string} className="rounded-xl bg-surface-2 px-3 py-2"><div className="num text-[18px] font-semibold">{n}</div><div className="text-muted">{l}</div></div>
        ))}
      </div>}
      <div className="no-scrollbar -mx-4 mb-3 flex gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        {(["todas", "novas", "conferir"] as const).map((k) => <button key={k} type="button" data-active={filter === k} onClick={() => setFilter(k)} className="chip shrink-0">{k === "todas" ? "Todas" : k === "novas" ? "Novas" : "Conferir"}</button>)}
      </div>
      <ul className="divide-y divide-line rounded-2xl border border-line">
        {shown.map((r) => {
          const d = dec[r.id];
          const kind = r.amount > 0 ? "income" : "expense";
          return (
            <li key={r.id} className={clsx("px-3 py-3 sm:px-4", d.action === "skip" && "opacity-70")} data-testid="statement-line">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="truncate text-[14px] font-medium">{r.description}</div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[12px] text-faint"><span>{fmtDate(r.date)}</span><span className={clsx("rounded-md px-1.5 py-px font-medium", STATUS[r.status].c)}>{STATUS[r.status].l}</span></div>
                </div>
                <span className={clsx("num shrink-0 text-[14.5px] font-semibold", r.amount > 0 ? "text-lime" : "")}>{formatBRL(r.amount, { signed: true })}</span>
              </div>
              {(r.matchDescription || r.note) && (
                <p className="mt-1 text-[12px] text-muted">
                  {r.matchDescription && <>Corresponde a: “{r.matchDescription}” · {formatBRL(r.matchAmount ?? 0)} em {fmtDate(r.matchDate ?? r.date)}. </>}
                  {r.note}
                </p>
              )}
              {!done && r.status !== "imported" && (
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <select aria-label="Ação" className="input h-10 text-[13.5px]" value={d.action} onChange={(e) => set(r.id, { action: e.target.value as Action })}>
                    {options(r).map((o) => <option key={o} value={o}>{ACTION_LABEL[o]}</option>)}
                  </select>
                  {d.action === "create" && <CategorySelect categories={refs.categories} kind={kind} value={d.category_id ?? ""} onChange={(v) => set(r.id, { category_id: v || null })} name={`cat_${r.id}`} />}
                  {d.action === "transfer" && (
                    <select aria-label={r.amount < 0 ? "Conta de destino" : "Conta de origem"} className="input h-10 text-[13.5px]" value={d.to_account_id ?? ""} onChange={(e) => set(r.id, { to_account_id: e.target.value || null })}>
                      <option value="">{r.amount < 0 ? "Para qual conta?" : "De qual conta?"}</option>
                      {others.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                    </select>
                  )}
                </div>
              )}
            </li>
          );
        })}
        {!shown.length && <li className="px-4 py-6 text-center text-[13.5px] text-muted">Nenhuma linha neste filtro.</li>}
      </ul>
      {!done && (
        <ActionForm action={confirmStatement} className="mt-4" keepOpen onDone={(st) => { if (st?.ok) setTimeout(() => window.location.reload(), 600); }}>
          <input type="hidden" name="ws" value={ws} /><input type="hidden" name="id" value={id} /><input type="hidden" name="decisions" value={payload} />
          <p className="text-[12.5px] text-faint">Transferências não contam como receita nem despesa. Linhas “Já registrada” e “Ignorar” não criam lançamentos.</p>
          <Submit className="h-12 w-full" pendingText="Conciliando…">Confirmar importação ({count("create") + count("transfer")} nova{count("create") + count("transfer") === 1 ? "" : "s"}, {count("settle")} baixa{count("settle") === 1 ? "" : "s"})</Submit>
        </ActionForm>
      )}
    </div>
  );
}

/** Oferta “manter essa preferência” na tela do item recém-confirmado. */
export function ConfirmedOffer({ ws, offer }: { ws: string; offer: RuleOfferData }) {
  const [open, setOpen] = useState(true);
  return open ? <RuleOffer ws={ws} offer={offer} onDone={() => setOpen(false)} /> : null;
}
