"use server";
import { createHash } from "node:crypto";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getWorkspace, type WorkspaceCtx } from "@/lib/data/workspace";
import { hasFeature } from "@/lib/plans";
import { sniffType } from "@/lib/files";
import { todayISO } from "@/lib/finance/dates";
import { classifyDocument, keyFromQr, normalizeExtraction, type DocSuggestion, type RawExtraction } from "@/lib/fiscal";
import { claude, consumeQuota, FALLBACK, logAiFailure, MODEL, recordUsage, textOf } from "@/lib/ai/claude";
import { logEvent } from "@/lib/log";
import { categorize, findDuplicates, loadLearning, ownerNames } from "@/lib/intelligence/server";
import { draftConfidence, type EntryDraft } from "@/lib/intelligence/types";

const MAX_FILES = 4;
const MAX_TOTAL = 4 * 1024 * 1024;
const ALLOWED = ["application/pdf", "image/png", "image/jpeg", "image/webp", "image/heic"];
const VISION = ["image/png", "image/jpeg", "image/webp"]; // formatos que o modelo lê; HEIC é guardado, mas não lido

export interface DocumentReadResult {
  ok: true;
  inboxId: string;
  attachments: { id: string; name: string }[];
  suggestion: DocSuggestion | null;
  draft: EntryDraft | null;
  categoryId: string | null;
  categorySource: "historico" | "ia" | "regra" | "palavra-chave" | null;
  duplicates: EntryDraft["duplicates"];
  engine: "claude" | "cache" | "none";
  notice: string | null;
}

// A API limita a 16 os campos com união de tipos (type em lista ou anyOf). Por isso os textos
// usam "" para "ausente" (convertido para null em blankToNull) e só números e listas fechadas aceitam null.
const SCHEMA = {
  type: "object", additionalProperties: false,
  required: ["is_financial_document", "document_type", "movement", "merchant_name", "cnpj", "date", "time", "due_date", "total", "discount", "taxes", "number", "series", "access_key", "payment_method", "installments", "payer_name", "payee_name", "items", "category", "confidence"],
  properties: {
    is_financial_document: { type: "boolean", description: "true se for nota fiscal, cupom, recibo, comprovante, fatura, boleto ou extrato" },
    document_type: { anyOf: [{ type: "string", enum: ["nfce", "nfe", "cupom", "recibo", "comprovante_pix", "comprovante_cartao", "comprovante_transferencia", "boleto", "fatura", "extrato", "outro"] }, { type: "null" }] },
    movement: { type: "string", enum: ["purchase", "bill", "income", "transfer", "statement", "none"], description: "purchase = compra/pagamento já feito; bill = boleto ou fatura ainda a pagar; income = recibo de valor recebido; transfer = comprovante de Pix/TED/transferência; statement = extrato; none = não é movimentação" },
    merchant_name: { type: "string", description: "Estabelecimento (fantasia, se houver) ou, em comprovantes de Pix/TED, o recebedor" },
    cnpj: { type: "string", description: "CNPJ do emitente/recebedor exatamente como impresso" },
    date: { type: "string", description: "Data da compra/emissão/operação YYYY-MM-DD" },
    time: { type: "string", description: "HH:MM" },
    due_date: { type: "string", description: "Vencimento YYYY-MM-DD (boleto/fatura)" },
    total: { type: ["number", "null"], description: "Valor total pago (ou a pagar) em reais. null se ilegível." },
    discount: { type: ["number", "null"] },
    taxes: { type: ["number", "null"], description: "Tributos aproximados informados" },
    number: { type: "string", description: "Número da nota/documento" },
    series: { type: "string" },
    access_key: { type: "string", description: "Chave de acesso de 44 dígitos, só os dígitos, se impressa" },
    payment_method: { anyOf: [{ type: "string", enum: ["cash", "pix", "debit", "credit", "boleto", "transfer", "app", "other"] }, { type: "null" }] },
    installments: { type: ["integer", "null"], description: "Número de parcelas, se parcelado" },
    payer_name: { type: "string", description: "Pagador/origem (comprovantes de Pix/TED/boleto)" },
    payee_name: { type: "string", description: "Recebedor/destino (comprovantes de Pix/TED)" },
    items: { type: "array", description: "Itens da nota (até 40; o servidor descarta o excesso)", items: { type: "object", additionalProperties: false, required: ["description", "quantity", "unit_price", "total"], properties: { description: { type: "string" }, quantity: { type: ["number", "null"] }, unit_price: { type: ["number", "null"] }, total: { type: ["number", "null"] } } } },
    category: { type: "string", description: "Exatamente um nome da lista de categorias fornecida, ou \"\" se nenhum servir" },
    confidence: { type: "object", additionalProperties: false, required: ["total", "date", "merchant"], properties: { total: { type: "string", enum: ["high", "medium", "low"] }, date: { type: "string", enum: ["high", "medium", "low"] }, merchant: { type: "string", enum: ["high", "medium", "low"] } } },
  },
};

const SYSTEM = `Você extrai dados de documentos financeiros brasileiros (NFC-e, NF-e, cupom, recibo, comprovante de cartão/Pix/TED, boleto, fatura).
Regras obrigatórias:
- Copie apenas o que está visível no documento. Nunca invente nem estime valores, datas, CNPJ, nomes ou itens.
- Se um campo estiver ilegível ou ausente, use "" nos textos e null nos números e listas, com confiança "low".
- "total" é o valor efetivamente pago (após descontos), ou o valor a pagar em boletos/faturas. Valores em reais com ponto decimal.
- Em comprovantes de Pix/TED, preencha pagador e recebedor como impressos.
- A categoria deve ser exatamente um dos nomes listados, escolhida pelo tipo de estabelecimento e pelos itens; se nenhum servir, "".
- Forma de pagamento: credit (crédito), debit (débito), pix, cash (dinheiro), boleto, transfer, app (vale/app), other.`;

/** Textos vazios vindos da IA significam "ausente". */
function blankToNull(o: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === "string" && !v.trim() ? null : v]));
}

type SB = Awaited<ReturnType<typeof createClient>>;
type Parsed = { name: string; type: string; bytes: Buffer; hash: string };

const NOTICE = {
  noAi: "A leitura automática não está disponível neste ambiente. O documento foi guardado; preencha os dados.",
  heic: "Formato HEIC não pode ser lido automaticamente. O documento foi guardado; preencha os dados ou envie em JPG/PDF.",
  quota: "Limite diário de leituras com IA atingido. O documento ficou guardado na caixa de entrada; preencha os dados agora ou tente a leitura amanhã.",
  unsafe: "Não consegui ler o documento com segurança. Ele foi guardado; preencha os dados.",
  failed: "A leitura automática falhou agora. O documento foi guardado; preencha os dados ou tente ler de novo pela caixa de entrada.",
  statement: "Parece um extrato. Para importar várias movimentações de uma vez, envie o arquivo OFX ou CSV do banco em “Importar extrato”.",
  none: "O arquivo não parece ser uma movimentação financeira. Confira antes de lançar ou descarte.",
};

/** Lê foto(s) ou PDF de um documento e prepara um lançamento PARA REVISÃO na caixa de entrada. Nada é lançado aqui. */
export async function readDocument(fd: FormData): Promise<DocumentReadResult | { ok: false; error: string }> {
  const ws = z.string().uuid().safeParse(fd.get("ws"));
  if (!ws.success) return { ok: false, error: "Ambiente inválido." };
  const ctx = await getWorkspace(ws.data);
  if (!ctx.canOperate) return { ok: false, error: "Seu perfil neste ambiente não pode registrar lançamentos." };
  const files = fd.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  if (!files.length) return { ok: false, error: "Selecione uma foto ou um PDF." };
  if (files.length > MAX_FILES) return { ok: false, error: `Envie no máximo ${MAX_FILES} arquivos por documento.` };
  if (files.reduce((t, f) => t + f.size, 0) > MAX_TOTAL) return { ok: false, error: "Arquivos grandes demais (máx. 4 MB no total). Envie fotos menores." };

  const sb = await createClient();
  const parsed: Parsed[] = [];
  for (const file of files) {
    const bytes = Buffer.from(await file.arrayBuffer());
    const type = sniffType(new Uint8Array(bytes.subarray(0, 16)));
    if (!type || !ALLOWED.includes(type)) return { ok: false, error: `“${file.name.slice(0, 40)}” não é uma imagem ou PDF válido.` };
    parsed.push({ name: file.name.slice(0, 200), type, bytes, hash: createHash("sha256").update(bytes).digest("hex") });
  }
  const qrKey = keyFromQr(String(fd.get("qr") ?? ""));

  // 1) item da caixa de entrada (o documento recebido NÃO é um lançamento)
  const item = await sb.from("inbox_items").insert({ workspace_id: ws.data, created_by: ctx.userId, kind: "document", status: "processing", title: parsed[0].name.slice(0, 140) }).select("id").single();
  if (item.error) return { ok: false, error: "Não foi possível registrar o documento." };
  const inboxId = item.data.id as string;

  // 2) guarda os originais antes de qualquer leitura
  const attachments: { id: string; name: string }[] = [];
  for (const p of parsed) {
    const safe = p.name.normalize("NFD").replace(/[^\w.\-]+/g, "_").slice(-60) || "documento";
    const path = `${ws.data}/${crypto.randomUUID()}-${safe}`;
    const up = await sb.storage.from("documents").upload(path, p.bytes, { contentType: p.type, upsert: false });
    if (up.error) { await sb.from("inbox_items").update({ status: "error", error: "Falha ao guardar o arquivo." }).eq("id", inboxId); return { ok: false, error: "Não foi possível guardar o documento. Tente novamente." }; }
    const ins = await sb.from("attachments").insert({ workspace_id: ws.data, kind: "receipt", path, file_name: p.name, mime_type: p.type, size_bytes: p.bytes.length, uploaded_by: ctx.userId, content_hash: p.hash, fiscal_key: qrKey, inbox_item_id: inboxId }).select("id").single();
    if (ins.error) { await sb.storage.from("documents").remove([path]); await sb.from("inbox_items").update({ status: "error", error: "Falha ao registrar o arquivo." }).eq("id", inboxId); return { ok: false, error: "Não foi possível registrar o documento." }; }
    attachments.push({ id: ins.data.id, name: p.name });
  }

  const r = await processDocument(ctx, sb, inboxId, parsed, qrKey);
  return { ok: true, inboxId, attachments, ...r };
}

/** Lê de novo um documento já guardado (erro, cota atingida). Consome cota só se a IA for chamada. */
export async function retryDocument(wsId: string, itemId: string): Promise<{ ok: boolean; error?: string; notice?: string | null }> {
  const ws = z.string().uuid().parse(wsId), id = z.string().uuid().parse(itemId);
  const ctx = await getWorkspace(ws);
  if (!ctx.canOperate) return { ok: false, error: "Sem permissão." };
  const sb = await createClient();
  const { data: it } = await sb.from("inbox_items").select("id, kind, status, processed_at, received_at").eq("id", id).eq("workspace_id", ws).maybeSingle();
  if (!it || it.kind !== "document") return { ok: false, error: "Item não encontrado." };
  if (!["error", "pending", "ready", "processing"].includes(it.status)) return { ok: false, error: "Este item já foi concluído." };
  const { data: atts } = await sb.from("attachments").select("path, file_name, mime_type, content_hash, fiscal_key").eq("inbox_item_id", id).eq("workspace_id", ws);
  if (!atts?.length) return { ok: false, error: "O documento original não está mais disponível." };
  const parsed: Parsed[] = [];
  for (const a of atts) {
    const dl = await sb.storage.from("documents").download(a.path);
    if (dl.error || !dl.data) return { ok: false, error: "Não foi possível abrir o documento guardado." };
    parsed.push({ name: a.file_name, type: a.mime_type ?? "", bytes: Buffer.from(await dl.data.arrayBuffer()), hash: a.content_hash ?? "" });
  }
  await sb.from("inbox_items").update({ status: "processing", error: null }).eq("id", id);
  const r = await processDocument(ctx, sb, id, parsed, atts.find((a) => a.fiscal_key)?.fiscal_key ?? null, { skipCache: true });
  return { ok: true, notice: r.notice };
}

async function finishItem(sb: SB, id: string, patch: Record<string, unknown>) {
  await sb.from("inbox_items").update({ ...patch, processed_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq("id", id);
}

async function processDocument(ctx: WorkspaceCtx, sb: SB, inboxId: string, parsed: Parsed[], qrKey: string | null, opts: { skipCache?: boolean } = {}): Promise<Omit<DocumentReadResult, "ok" | "inboxId" | "attachments">> {
  const ws = ctx.ws.id;
  const hashes = parsed.map((p) => p.hash).filter(Boolean);
  const empty = { suggestion: null, draft: null, categoryId: null, categorySource: null, duplicates: [] as EntryDraft["duplicates"] };
  const fileDups = await findDuplicates(sb, ws, { hashes, accessKey: qrKey, excludeItem: inboxId });

  // Reaproveita a leitura de um arquivo idêntico já lido neste ambiente (sem custo de IA)
  let s: DocSuggestion | null = null;
  let engine: DocumentReadResult["engine"] = "none";
  if (!opts.skipCache && hashes.length) {
    const { data: same } = await sb.from("attachments").select("inbox_item_id").eq("workspace_id", ws).in("content_hash", hashes).not("inbox_item_id", "is", null).neq("inbox_item_id", inboxId).limit(5);
    const ids = [...new Set((same ?? []).map((x) => x.inbox_item_id as string))];
    if (ids.length) {
      const { data: prev } = await sb.from("inbox_items").select("suggestion").in("id", ids).not("suggestion", "is", null).limit(1);
      const doc = (prev?.[0]?.suggestion as EntryDraft | null)?.doc;
      if (doc) { s = doc; engine = "cache"; }
    }
  }

  if (!s) {
    const readable = parsed.filter((p) => VISION.includes(p.type) || p.type === "application/pdf");
    const ai = hasFeature(ctx.sub, "ai") ? claude() : null;
    const manual = async (notice: string, status: "ready" | "pending" = "ready") => {
      const draft = blankDraft(fileDups);
      await finishItem(sb, inboxId, { status, engine: null, confidence: "low", suggestion: draft, error: null });
      return { ...empty, draft, duplicates: fileDups, engine: "none" as const, notice };
    };
    if (!ai) return manual(NOTICE.noAi);
    if (!readable.length) return manual(NOTICE.heic);
    if (!(await consumeQuota())) return manual(NOTICE.quota, "pending");

    const { data: cats } = await sb.from("categories").select("name, kind").eq("workspace_id", ws).eq("archived", false);
    const names = (cats ?? []).map((c) => `${c.name} (${c.kind === "income" ? "receita" : "despesa"})`);
    try {
      const t0 = Date.now();
      const content = [
        ...readable.map((p) => p.type === "application/pdf"
          ? { type: "document" as const, source: { type: "base64" as const, media_type: "application/pdf" as const, data: p.bytes.toString("base64") } }
          : { type: "image" as const, source: { type: "base64" as const, media_type: p.type as "image/png" | "image/jpeg" | "image/webp", data: p.bytes.toString("base64") } }),
        { type: "text" as const, text: `Hoje é ${todayISO()}. Categorias do usuário: ${names.join(", ") || "(nenhuma)"}.\nExtraia os dados ${readable.length > 1 ? "destas imagens (são partes do MESMO documento)" : "deste documento"}.` },
      ];
      const msg = await ai.beta.messages.create(
        { model: MODEL, max_tokens: 2500, ...FALLBACK, output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMA } }, system: SYSTEM, messages: [{ role: "user", content }] },
        { timeout: 45_000 },
      );
      await recordUsage("document", msg, Date.now() - t0);
      if (msg.stop_reason !== "end_turn") return manual(NOTICE.unsafe);
      s = normalizeExtraction(blankToNull(JSON.parse(textOf(msg))) as unknown as RawExtraction, { today: todayISO(), categoryNames: (cats ?? []).map((c) => c.name), qrKey });
      engine = "claude";
    } catch (e) {
      const code = logAiFailure("document", e);
      const draft = blankDraft(fileDups);
      await finishItem(sb, inboxId, { status: "error", error: `A leitura automática falhou${code ? ` (${code})` : ""}.`.slice(0, 200), suggestion: draft, confidence: "low" });
      return { ...empty, draft, duplicates: fileDups, engine: "none", notice: NOTICE.failed };
    }
  }

  // Chave lida no documento (sem QR) também fica no anexo para detectar a mesma nota no futuro
  if (s.accessKey && s.accessKey !== qrKey) {
    const { data: atts } = await sb.from("attachments").select("id").eq("inbox_item_id", inboxId);
    await sb.rpc("set_document_key", { p_ids: (atts ?? []).map((a) => a.id), p_key: s.accessKey });
  }
  const draft = await buildDocumentDraft(ctx, sb, inboxId, s, qrKey, fileDups);
  draft.engine = engine;
  const conf = draftConfidence(draft);
  await finishItem(sb, inboxId, {
    status: "ready", engine, error: null, suggestion: draft, title: draft.description.slice(0, 140) || null, confidence: conf,
    amount: draft.amountCents ? (draft.amountCents / 100).toFixed(2) : null, occurred_on: draft.date, classification: draft.classification,
  });
  logEvent("info", "document.read", { files: parsed.length, pdf: parsed.some((p) => p.type === "application/pdf"), engine, low: s.low.length, dup: draft.duplicates.length, cls: draft.classification });
  const notice = s.movement === "statement" ? NOTICE.statement : s.movement === "none" ? NOTICE.none : null;
  const src = draft.category?.source ?? null;
  return { suggestion: s, draft, categoryId: draft.categoryId, categorySource: src, duplicates: draft.duplicates, engine, notice };
}

function blankDraft(duplicates: EntryDraft["duplicates"]): EntryDraft {
  return {
    type: "expense", amountCents: null, date: null, description: "", categoryId: null, category: null, accountId: null, cardId: null, contactId: null,
    paymentMethod: null, installments: null, status: "paid", dueDate: null, notes: "", low: ["amount", "date", "description", "category"], missing: ["amount"],
    warnings: [], classification: "expense", ruleText: null, ruleCnpj: null, doc: null, duplicates, engine: "none",
  };
}

async function buildDocumentDraft(ctx: WorkspaceCtx, sb: SB, inboxId: string, s: DocSuggestion, qrKey: string | null, fileDups: EntryDraft["duplicates"]): Promise<EntryDraft> {
  const ws = ctx.ws.id;
  const L = await loadLearning(sb, ws);
  const { data: cards } = await sb.from("credit_cards").select("id").eq("workspace_id", ws).eq("archived", false);

  const near = await findDuplicates(sb, ws, { cnpj: s.cnpj, number: s.number, accessKey: s.accessKey && s.accessKey !== qrKey ? s.accessKey : null, amountCents: s.amountCents, date: s.date, excludeItem: inboxId, type: s.movement === "income" ? "income" : "expense" });
  const duplicates = [...fileDups, ...near.filter((n) => !fileDups.some((f) => f.kind === n.kind && f.txId === n.txId))];
  // comprovante (Pix/cartão/recibo) com lançamento de mesmo valor em até 3 dias → provavelmente já registrado
  const receiptLike = s.movement === "transfer" || /comprovante|recibo/.test(s.documentType ?? "");
  const matchesExisting = duplicates.some((d) => d.kind === "valor" && d.txId) && (receiptLike || duplicates.some((d) => d.kind !== "valor"));
  const { classification, typeLow } = classifyDocument(s, { owners: await ownerNames(sb, ctx), matchesExisting });

  const type: EntryDraft["type"] = classification === "income" ? "income" : classification === "transfer" ? "transfer" : "expense";
  const kind = type === "income" ? "income" : "expense";
  const fallbackId = s.categoryName ? L.categories.find((c) => c.name === s.categoryName && c.kind === kind)?.id ?? null : null;
  const cat = type === "transfer" ? null : { r: categorize(L, { text: s.merchant, cnpj: s.cnpj, type: kind, fallbackId, fallbackSource: "ia" }) };

  const low = new Set(s.low);
  if (cat?.r.categoryId) low.delete("category");
  if (typeLow) low.add("type");
  let cardId: string | null = null, accountId: string | null = null;
  if (s.paymentMethod === "credit" && kind === "expense") {
    cardId = cat?.r.lastSource?.cardId ?? (cards?.length === 1 ? cards[0].id : null);
    if (!cardId && (cards?.length ?? 0) > 1) low.add("payment");
    if (cardId && !cat?.r.lastSource?.cardId && (cards?.length ?? 0) > 1) low.add("payment");
  } else if (cat?.r.lastSource?.accountId) accountId = cat.r.lastSource.accountId;

  const pending = classification === "payment";
  const date = pending ? (s.dueDate ?? s.date) : s.date;
  const extra = [s.cnpj && `CNPJ ${s.cnpj.length === 14 ? `${s.cnpj.slice(0, 2)}.${s.cnpj.slice(2, 5)}.${s.cnpj.slice(5, 8)}/${s.cnpj.slice(8, 12)}-${s.cnpj.slice(12)}` : s.cnpj}`, s.number && `Nota nº ${s.number}${s.series ? `/${s.series}` : ""}`].filter(Boolean).join(" · ");
  const items = s.items.length ? `Itens: ${s.items.slice(0, 8).map((i) => i.description).join(", ")}${s.items.length > 8 ? ` e mais ${s.items.length - 8}` : ""}.` : "";
  const description = (classification === "income" ? (s.payer ?? s.merchant) : classification === "transfer" ? "Transferência entre contas" : s.merchant ?? s.payee) ?? "";
  const missing = [...(!s.amountCents ? ["amount"] : []), ...(!date ? ["date"] : [])];

  return {
    type, amountCents: s.amountCents, date, description: description.slice(0, 140), categoryId: cat?.r.categoryId ?? null,
    category: cat ? { source: cat.r.source, reason: cat.r.reason, confidence: cat.r.confidence, ruleId: cat.r.ruleId, historyCount: cat.r.historyCount } : null,
    accountId, cardId, contactId: null, paymentMethod: cardId ? "credit" : s.paymentMethod, installments: s.installments,
    status: pending ? "pending" : "paid", dueDate: pending ? s.dueDate : null, notes: [items, extra].filter(Boolean).join("\n"),
    low: [...low], missing, warnings: s.warnings, classification, ruleText: s.merchant, ruleCnpj: s.cnpj, doc: s, duplicates, engine: "none",
  };
}

/** Descarta um documento enviado para leitura quando o usuário desiste (antes de salvar o lançamento). */
export async function discardPendingDocument(wsId: string, ids: string[], inboxId?: string | null) {
  const ws = z.string().uuid().parse(wsId);
  const list = z.array(z.string().uuid()).max(MAX_FILES).parse(ids);
  const sb = await createClient();
  if (list.length) {
    const { data } = await sb.from("attachments").select("id, path").eq("workspace_id", ws).in("id", list).is("transaction_id", null);
    if (data?.length) {
      await sb.storage.from("documents").remove(data.map((d) => d.path));
      await sb.from("attachments").delete().in("id", data.map((d) => d.id));
    }
  }
  if (inboxId && z.string().uuid().safeParse(inboxId).success) await sb.from("inbox_items").update({ status: "discarded", updated_at: new Date().toISOString() }).eq("id", inboxId).eq("workspace_id", ws).neq("status", "confirmed");
}
