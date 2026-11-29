"use server";
import { z } from "zod";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getWorkspace } from "@/lib/data/workspace";
import { sniffType } from "@/lib/files";
import { interpretText } from "@/lib/intelligence/interpret";
import { decodeText, parseStatement } from "@/lib/intelligence/statement";
import { loadReconciliation } from "@/lib/intelligence/server";
import { draftConfidence, isStatement, type InboxRow, type StatementDraft } from "@/lib/intelligence/types";
import { logEvent } from "@/lib/log";
import { db, fail, refresh, type ActionState } from "./_util";

const uuid = z.string().uuid();
const now = () => new Date().toISOString();

/** Frase digitada ou falada → item da caixa de entrada com lançamento preparado (não registra nada). */
export async function captureText(wsId: string, text: string, via: "text" | "voice" = "text"): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const ws = uuid.safeParse(wsId);
  const t = z.string().trim().min(3).max(300).safeParse(text);
  if (!ws.success) return { ok: false, error: "Ambiente inválido." };
  if (!t.success) return { ok: false, error: "Escreva uma frase curta, como “gastei 85 reais no mercado hoje”." };
  const ctx = await getWorkspace(ws.data);
  if (!ctx.canOperate) return { ok: false, error: "Seu perfil neste ambiente não pode registrar lançamentos." };
  const sb = await createClient();
  const ins = await sb.from("inbox_items").insert({ workspace_id: ws.data, created_by: ctx.userId, kind: via, status: "processing", input_text: t.data }).select("id").single();
  if (ins.error) return { ok: false, error: "Não foi possível registrar a mensagem." };
  try {
    const d = await interpretText(ctx, t.data);
    await sb.from("inbox_items").update({
      status: "ready", suggestion: d, engine: d.engine === "claude" ? "claude" : "local", confidence: draftConfidence(d), classification: d.classification,
      title: d.description.slice(0, 140), amount: d.amountCents ? db(d.amountCents) : null, occurred_on: d.date, processed_at: now(), updated_at: now(),
    }).eq("id", ins.data.id);
  } catch {
    await sb.from("inbox_items").update({ status: "error", error: "Não foi possível interpretar a mensagem.", processed_at: now() }).eq("id", ins.data.id);
  }
  return { ok: true, id: ins.data.id };
}

const MAX_STATEMENT = 2 * 1024 * 1024;

/** Extrato OFX/CSV → item da caixa de entrada para conciliação. Leitura determinística (sem IA, sem custo). */
export async function captureStatement(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const f = z.object({ ws: uuid, account_id: z.string().uuid("Escolha a conta do extrato") }).parse({ ws: fd.get("ws"), account_id: fd.get("account_id") });
    const ctx = await getWorkspace(f.ws);
    if (!ctx.canWrite) return { error: "Importar extratos exige um perfil financeiro (proprietário, administrador, gestor ou financeiro)." };
    const file = fd.get("file");
    if (!(file instanceof File) || !file.size) return { error: "Selecione o arquivo do extrato." };
    if (file.size > MAX_STATEMENT) return { error: "Arquivo grande demais (máx. 2 MB). Exporte um período menor." };
    const bytes = new Uint8Array(await file.arrayBuffer());
    const sniff = sniffType(bytes.subarray(0, 16));
    if (sniff === "application/pdf") return { error: "Extrato em PDF ainda não é importado automaticamente: o formato muda de banco para banco e a leitura não seria confiável. No app ou site do banco, exporte o extrato em OFX (Money/Quicken) ou CSV/Excel." };
    if (sniff) return { error: "Envie o arquivo OFX ou CSV do extrato (imagens não são extratos)." };
    const parsed = parseStatement(decodeText(bytes));
    if (!parsed) return { error: "Formato não reconhecido. Envie um arquivo OFX ou CSV exportado do banco." };
    if (!parsed.lines.length) return { error: "Não encontrei movimentações no arquivo. Confira se o CSV tem colunas de data e valor." };
    if (parsed.lines.length > 1500) return { error: "Extrato com muitas linhas (máx. 1.500). Exporte um período menor." };
    const sb = await createClient();
    const { data: acc } = await sb.from("financial_accounts").select("id, name").eq("id", f.account_id).eq("workspace_id", f.ws).maybeSingle();
    if (!acc) return { error: "Conta não encontrada neste ambiente." };
    const draft: StatementDraft = { accountId: acc.id, format: parsed.format, bank: parsed.bank, period: parsed.period, skipped: parsed.skipped, fileName: file.name.slice(0, 120), lines: parsed.lines };
    const ins = await sb.from("inbox_items").insert({
      workspace_id: f.ws, created_by: ctx.userId, kind: "statement", status: "ready", engine: "parser", confidence: "high", suggestion: draft,
      title: `Extrato ${acc.name} (${parsed.lines.length} movimentações)`.slice(0, 140), occurred_on: parsed.period?.to ?? null, processed_at: now(),
    }).select("id").single();
    if (ins.error) return { error: "Não foi possível registrar o extrato." };
    logEvent("info", "statement.read", { format: parsed.format, lines: parsed.lines.length, skipped: parsed.skipped });
    redirect(`${ctx.base}/inteligencia/caixa/${ins.data.id}`);
  } catch (e) {
    if ((e as { digest?: string })?.digest?.startsWith("NEXT_REDIRECT")) throw e;
    return fail(e);
  }
}

const Decision = z.object({
  line: z.string().min(1).max(130),
  action: z.enum(["create", "link", "settle", "transfer", "skip"]),
  category_id: z.string().uuid().nullable().optional(),
  to_account_id: z.string().uuid().nullable().optional(),
  description: z.string().trim().min(1).max(140).optional(),
});

/** Confirma a importação: cria apenas o que o usuário marcou; vincula e dá baixa no que já existe. */
export async function confirmStatement(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const f = z.object({ ws: uuid, id: uuid, decisions: z.string().max(400_000) }).parse({ ws: fd.get("ws"), id: fd.get("id"), decisions: fd.get("decisions") });
    const decisions = z.array(Decision).max(1500).parse(JSON.parse(f.decisions));
    const ctx = await getWorkspace(f.ws);
    if (!ctx.canWrite) return { error: "Importar extratos exige um perfil financeiro." };
    const sb = await createClient();
    const { data: item } = await sb.from("inbox_items").select("*").eq("id", f.id).eq("workspace_id", f.ws).maybeSingle();
    const it = item as InboxRow | null;
    if (!it || !isStatement(it.suggestion)) return { error: "Extrato não encontrado." };
    if (it.status === "confirmed") return { error: "Este extrato já foi importado." };
    const draft = it.suggestion;
    // o servidor refaz a conciliação: valores, datas e correspondências vêm do arquivo guardado, nunca do navegador
    const rows = await loadReconciliation(f.ws, draft);
    const byLine = new Map(rows.map((r) => [r.id, r]));
    const { data: cats } = await sb.from("categories").select("id, kind").eq("workspace_id", f.ws);
    const { data: accs } = await sb.from("financial_accounts").select("id").eq("workspace_id", f.ws);
    const catKind = new Map((cats ?? []).map((c) => [c.id, c.kind]));
    const accIds = new Set((accs ?? []).map((a) => a.id));
    const user = ctx.userId;

    const inserts: Record<string, unknown>[] = [];
    let linked = 0, settled = 0, skipped = 0;
    for (const d of decisions) {
      const r = byLine.get(d.line);
      if (!r || r.status === "imported" || d.action === "skip") { skipped++; continue; }
      const abs = Math.abs(r.amount), desc = (d.description ?? r.description).slice(0, 140);
      if (d.action === "create") {
        const type = r.amount > 0 ? "income" : "expense";
        const cat = d.category_id && catKind.get(d.category_id) === type ? d.category_id : null;
        inserts.push({ workspace_id: f.ws, type, status: "paid", amount: db(abs), description: desc, category_id: cat, account_id: draft.accountId, date: r.date, competence_date: r.date, paid_at: r.date, source: "import", external_id: r.id, created_by: user });
      } else if (d.action === "transfer") {
        if (!d.to_account_id || !accIds.has(d.to_account_id) || d.to_account_id === draft.accountId) return { error: `Escolha a outra conta da transferência “${desc}”.` };
        const [from, to] = r.amount < 0 ? [draft.accountId, d.to_account_id] : [d.to_account_id, draft.accountId];
        inserts.push({ workspace_id: f.ws, type: "transfer", status: "paid", amount: db(abs), description: desc, account_id: from, to_account_id: to, date: r.date, competence_date: r.date, paid_at: r.date, source: "import", external_id: r.id, created_by: user });
      } else if (d.action === "link" && r.matchId) {
        const u = await sb.from("transactions").update({ external_id: r.id }).eq("id", r.matchId).eq("workspace_id", f.ws).is("external_id", null).select("id");
        if (u.data?.length) linked++;
      } else if (d.action === "settle" && r.matchId && r.status === "pending_match") {
        const u = await sb.from("transactions").update({ status: "paid", paid_at: r.date, account_id: draft.accountId, external_id: r.id }).eq("id", r.matchId).eq("workspace_id", f.ws).eq("status", "pending").select("id");
        if (u.data?.length) settled++;
      } else skipped++;
    }
    let created = 0;
    for (let i = 0; i < inserts.length; i += 200) {
      const chunk = inserts.slice(i, i + 200);
      const { error } = await sb.from("transactions").insert(chunk);
      if (error) return { error: created ? `${created} movimentações importadas; o restante falhou: ${fail(new Error(error.message))?.error}` : fail(new Error(error.message))?.error };
      created += chunk.length;
    }
    await sb.rpc("confirm_inbox_item", { p_item: f.id, p_tx: null, p_count: created + settled });
    refresh(f.ws);
    logEvent("info", "statement.import", { created, linked, settled, skipped });
    const parts = [created && `${created} nova${created > 1 ? "s" : ""}`, settled && `${settled} baixa${settled > 1 ? "s" : ""}`, linked && `${linked} já existente${linked > 1 ? "s" : ""} conferida${linked > 1 ? "s" : ""}`].filter(Boolean);
    return { ok: true, message: parts.length ? `Extrato conciliado: ${parts.join(", ")}.` : "Nada foi importado (todas as linhas foram ignoradas)." };
  } catch (e) { return fail(e); }
}

/** Descarta um item: o documento original é apagado; nenhum lançamento é afetado. */
export async function discardInboxItem(wsId: string, itemId: string): Promise<{ ok: boolean; error?: string }> {
  const ws = uuid.parse(wsId), id = uuid.parse(itemId);
  const ctx = await getWorkspace(ws);
  if (!ctx.canOperate) return { ok: false, error: "Sem permissão." };
  const sb = await createClient();
  const { data: atts } = await sb.from("attachments").select("id, path").eq("inbox_item_id", id).eq("workspace_id", ws).is("transaction_id", null);
  if (atts?.length) {
    await sb.storage.from("documents").remove(atts.map((a) => a.path));
    await sb.from("attachments").delete().in("id", atts.map((a) => a.id));
  }
  const { error } = await sb.from("inbox_items").update({ status: "discarded", updated_at: now() }).eq("id", id).eq("workspace_id", ws).neq("status", "confirmed");
  if (error) return { ok: false, error: "Não foi possível descartar." };
  refresh(ws);
  return { ok: true };
}

/** Anexa o documento de um item a um lançamento que já existe (comprovante de algo já registrado). */
export async function attachToExisting(wsId: string, itemId: string, txId: string): Promise<{ ok: boolean; error?: string }> {
  const ws = uuid.parse(wsId), id = uuid.parse(itemId), tx = uuid.parse(txId);
  const ctx = await getWorkspace(ws);
  if (!ctx.canOperate) return { ok: false, error: "Sem permissão." };
  const sb = await createClient();
  const { data: t } = await sb.from("transactions").select("id").eq("id", tx).eq("workspace_id", ws).maybeSingle();
  if (!t) return { ok: false, error: "Lançamento não encontrado." };
  const { error } = await sb.rpc("confirm_inbox_item", { p_item: id, p_tx: tx, p_count: 0 });
  if (error) return { ok: false, error: "Não foi possível anexar." };
  refresh(ws);
  return { ok: true };
}
