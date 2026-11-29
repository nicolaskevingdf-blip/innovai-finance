"use server";
import { createHash } from "node:crypto";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getWorkspace } from "@/lib/data/workspace";
import { hasFeature } from "@/lib/plans";
import { sniffType } from "@/lib/files";
import { todayISO } from "@/lib/finance/dates";
import { keyFromQr, normalizeExtraction, type DocSuggestion, type RawExtraction } from "@/lib/fiscal";
import { claude, consumeQuota, FALLBACK, logAiFailure, MODEL, recordUsage, textOf } from "@/lib/ai/claude";
import { logEvent } from "@/lib/log";

const MAX_FILES = 4;
const MAX_TOTAL = 4 * 1024 * 1024;
const ALLOWED = ["application/pdf", "image/png", "image/jpeg", "image/webp", "image/heic"];
const VISION = ["image/png", "image/jpeg", "image/webp"]; // formatos que o modelo lê; HEIC é guardado, mas não lido

export interface DocumentReadResult {
  ok: true;
  attachments: { id: string; name: string }[];
  suggestion: DocSuggestion | null;
  categoryId: string | null;
  categorySource: "historico" | "ia" | null;
  duplicates: { kind: "arquivo" | "chave" | "valor"; when: string; description: string | null }[];
  engine: "claude" | "none";
  notice: string | null;
}

const SCHEMA = {
  type: "object", additionalProperties: false,
  required: ["is_financial_document", "document_type", "merchant_name", "cnpj", "date", "time", "total", "discount", "taxes", "number", "series", "access_key", "payment_method", "installments", "items", "category", "confidence"],
  properties: {
    is_financial_document: { type: "boolean", description: "true se for nota fiscal, cupom, recibo, comprovante, fatura ou boleto" },
    document_type: { type: ["string", "null"], enum: ["nfce", "nfe", "cupom", "recibo", "comprovante", "boleto", "fatura", "outro", null] },
    merchant_name: { type: ["string", "null"], description: "Nome do estabelecimento como impresso (fantasia, se houver)" },
    cnpj: { type: ["string", "null"], description: "CNPJ do emitente exatamente como impresso" },
    date: { type: ["string", "null"], description: "Data da compra/emissão YYYY-MM-DD" },
    time: { type: ["string", "null"], description: "HH:MM" },
    total: { type: ["number", "null"], description: "Valor total pago em reais. null se ilegível." },
    discount: { type: ["number", "null"] },
    taxes: { type: ["number", "null"], description: "Tributos aproximados informados" },
    number: { type: ["string", "null"], description: "Número da nota" },
    series: { type: ["string", "null"] },
    access_key: { type: ["string", "null"], description: "Chave de acesso de 44 dígitos, só os dígitos, se impressa" },
    payment_method: { type: ["string", "null"], enum: ["cash", "pix", "debit", "credit", "boleto", "transfer", "app", "other", null] },
    installments: { type: ["integer", "null"], description: "Número de parcelas, se parcelado" },
    items: { type: "array", maxItems: 40, items: { type: "object", additionalProperties: false, required: ["description", "quantity", "unit_price", "total"], properties: { description: { type: "string" }, quantity: { type: ["number", "null"] }, unit_price: { type: ["number", "null"] }, total: { type: ["number", "null"] } } } },
    category: { type: ["string", "null"], description: "Exatamente um nome da lista de categorias fornecida, ou null" },
    confidence: { type: "object", additionalProperties: false, required: ["total", "date", "merchant"], properties: { total: { type: "string", enum: ["high", "medium", "low"] }, date: { type: "string", enum: ["high", "medium", "low"] }, merchant: { type: "string", enum: ["high", "medium", "low"] } } },
  },
};

const SYSTEM = `Você extrai dados de documentos de compra brasileiros (NFC-e, NF-e, cupom, recibo, comprovante de cartão/Pix, boleto, fatura).
Regras obrigatórias:
- Copie apenas o que está visível no documento. Nunca invente nem estime valores, datas, CNPJ ou itens.
- Se um campo estiver ilegível ou ausente, use null e confiança "low".
- "total" é o valor efetivamente pago (após descontos). Valores em reais com ponto decimal.
- A categoria deve ser exatamente um dos nomes listados, escolhida pelo tipo de estabelecimento e pelos itens; se nenhum servir, null.
- Forma de pagamento: credit (crédito), debit (débito), pix, cash (dinheiro), boleto, transfer, app (vale/app), other.`;

/** Lê foto(s) ou PDF de um documento e prepara um lançamento PARA REVISÃO. Nada é lançado aqui. */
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
  const { data: u } = await sb.auth.getUser();
  const parsed: { file: File; type: string; bytes: Buffer; hash: string }[] = [];
  for (const file of files) {
    const bytes = Buffer.from(await file.arrayBuffer());
    const type = sniffType(new Uint8Array(bytes.subarray(0, 16)));
    if (!type || !ALLOWED.includes(type)) return { ok: false, error: `“${file.name.slice(0, 40)}” não é uma imagem ou PDF válido.` };
    parsed.push({ file, type, bytes, hash: createHash("sha256").update(bytes).digest("hex") });
  }
  const qrKey = keyFromQr(String(fd.get("qr") ?? ""));

  // Documento repetido: mesmo arquivo ou mesma chave de acesso já enviados neste ambiente
  const duplicates: DocumentReadResult["duplicates"] = [];
  const hashes = parsed.map((p) => p.hash);
  const { data: prev } = await sb.from("attachments").select("created_at, content_hash, fiscal_key, transactions(description)").eq("workspace_id", ws.data)
    .or([`content_hash.in.(${hashes.join(",")})`, ...(qrKey ? [`fiscal_key.eq.${qrKey}`] : [])].join(",")).limit(3);
  for (const p of prev ?? []) duplicates.push({ kind: p.fiscal_key && p.fiscal_key === qrKey ? "chave" : "arquivo", when: p.created_at, description: (p.transactions as unknown as { description: string } | null)?.description ?? null });

  // Guarda os originais já (sem lançamento): o vínculo acontece só quando o usuário confirmar
  const attachments: { id: string; name: string }[] = [];
  for (const p of parsed) {
    const safe = p.file.name.normalize("NFD").replace(/[^\w.\-]+/g, "_").slice(-60) || "documento";
    const path = `${ws.data}/${crypto.randomUUID()}-${safe}`;
    const up = await sb.storage.from("documents").upload(path, p.bytes, { contentType: p.type, upsert: false });
    if (up.error) return { ok: false, error: "Não foi possível guardar o documento. Tente novamente." };
    const ins = await sb.from("attachments").insert({ workspace_id: ws.data, kind: "receipt", path, file_name: p.file.name.slice(0, 200), mime_type: p.type, size_bytes: p.file.size, uploaded_by: u.user!.id, content_hash: p.hash, fiscal_key: qrKey }).select("id").single();
    if (ins.error) { await sb.storage.from("documents").remove([path]); return { ok: false, error: "Não foi possível registrar o documento." }; }
    attachments.push({ id: ins.data.id, name: p.file.name });
  }

  const base: DocumentReadResult = { ok: true, attachments, suggestion: null, categoryId: null, categorySource: null, duplicates, engine: "none", notice: null };
  const readable = parsed.filter((p) => VISION.includes(p.type) || p.type === "application/pdf");
  const ai = hasFeature(ctx.sub, "ai") ? claude() : null;
  if (!ai) return { ...base, notice: "A leitura automática não está disponível neste ambiente. O documento foi anexado; preencha os dados abaixo." };
  if (!readable.length) return { ...base, notice: "Formato HEIC não pode ser lido automaticamente. O documento foi anexado; preencha os dados ou envie em JPG/PDF." };
  if (!(await consumeQuota())) return { ...base, notice: "Limite diário de leituras com IA atingido. O documento foi anexado; preencha os dados abaixo." };

  const { data: cats } = await sb.from("categories").select("id,name,kind").eq("workspace_id", ws.data).eq("archived", false);
  const expenseCats = (cats ?? []).filter((c) => c.kind === "expense");
  const today = todayISO();
  try {
    const t0 = Date.now();
    const content = [
      ...readable.map((p) => p.type === "application/pdf"
        ? { type: "document" as const, source: { type: "base64" as const, media_type: "application/pdf" as const, data: p.bytes.toString("base64") } }
        : { type: "image" as const, source: { type: "base64" as const, media_type: p.type as "image/png" | "image/jpeg" | "image/webp", data: p.bytes.toString("base64") } }),
      { type: "text" as const, text: `Hoje é ${today}. Categorias de despesa do usuário: ${expenseCats.map((c) => c.name).join(", ") || "(nenhuma)"}.\nExtraia os dados ${readable.length > 1 ? "destas imagens (são partes do MESMO documento)" : "deste documento"}.` },
    ];
    const msg = await ai.beta.messages.create(
      { model: MODEL, max_tokens: 2500, ...FALLBACK, output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMA } }, system: SYSTEM, messages: [{ role: "user", content }] },
      { timeout: 45_000 },
    );
    await recordUsage("document", msg, Date.now() - t0);
    if (msg.stop_reason !== "end_turn") return { ...base, engine: "claude", notice: "Não consegui ler o documento com segurança. Ele foi anexado; preencha os dados abaixo." };
    const s = normalizeExtraction(JSON.parse(textOf(msg)) as RawExtraction, { today, categoryNames: expenseCats.map((c) => c.name), qrKey });

    // Categoria: o histórico do próprio usuário para o mesmo estabelecimento vale mais que a sugestão da IA
    let categoryId: string | null = null, categorySource: DocumentReadResult["categorySource"] = null;
    if (s.merchant) {
      const { data: hist } = await sb.from("transactions").select("category_id").eq("workspace_id", ws.data).ilike("description", `%${s.merchant.slice(0, 40).replace(/[%_]/g, "")}%`).not("category_id", "is", null).order("date", { ascending: false }).limit(1);
      if (hist?.[0]?.category_id && expenseCats.some((c) => c.id === hist[0].category_id)) { categoryId = hist[0].category_id; categorySource = "historico"; }
    }
    if (!categoryId && s.categoryName) { categoryId = expenseCats.find((c) => c.name === s.categoryName)?.id ?? null; categorySource = categoryId ? "ia" : null; }

    // Possível lançamento repetido: mesmo valor em data próxima
    if (s.amountCents && s.date) {
      const { data: same } = await sb.from("transactions").select("date, description, created_at").eq("workspace_id", ws.data).eq("amount", (s.amountCents / 100).toFixed(2)).gte("date", s.date).lte("date", s.date).limit(2);
      for (const t of same ?? []) duplicates.push({ kind: "valor", when: t.created_at, description: t.description });
    }
    // Chave lida do documento (sem QR) também serve para detectar duplicata e fica registrada no anexo
    if (s.accessKey && s.accessKey !== qrKey) {
      const { data: k } = await sb.from("attachments").select("created_at, transactions(description)").eq("workspace_id", ws.data).eq("fiscal_key", s.accessKey).limit(1);
      for (const p of k ?? []) duplicates.push({ kind: "chave", when: p.created_at, description: (p.transactions as unknown as { description: string } | null)?.description ?? null });
      await sb.rpc("set_document_key", { p_ids: attachments.map((a) => a.id), p_key: s.accessKey });
    }
    logEvent("info", "document.read", { files: parsed.length, pdf: parsed.some((p) => p.type === "application/pdf"), low: s.low.length, dup: duplicates.length });
    return { ...base, suggestion: s, categoryId, categorySource, engine: "claude" };
  } catch (e) {
    logAiFailure("document", e);
    return { ...base, notice: "A leitura automática falhou agora. O documento foi anexado; preencha os dados ou tente de novo." };
  }
}

/** Descarta um documento enviado para leitura quando o usuário desiste (antes de salvar o lançamento). */
export async function discardPendingDocument(wsId: string, ids: string[]) {
  const ws = z.string().uuid().parse(wsId);
  const list = z.array(z.string().uuid()).max(MAX_FILES).parse(ids);
  if (!list.length) return;
  const sb = await createClient();
  const { data } = await sb.from("attachments").select("id, path").eq("workspace_id", ws).in("id", list).is("transaction_id", null);
  if (data?.length) {
    await sb.storage.from("documents").remove(data.map((d) => d.path));
    await sb.from("attachments").delete().in("id", data.map((d) => d.id));
  }
}
