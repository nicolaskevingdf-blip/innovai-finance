/**
 * Regras determinísticas para documentos fiscais brasileiros (NF-e / NFC-e) e para validar
 * o que a IA leu de uma nota. Nada aqui inventa valores: campos que não passam na validação
 * são descartados e marcados como baixa confiança.
 */

export interface AccessKey {
  key: string; uf: string; year: number; month: number; cnpj: string; model: string; series: string; number: string; valid: boolean;
}

/** Dígito verificador da chave de acesso (módulo 11, pesos 2 a 9 da direita para a esquerda). */
export function accessKeyDV(first43: string): number {
  let sum = 0, w = 2;
  for (let i = first43.length - 1; i >= 0; i--) { sum += Number(first43[i]) * w; w = w === 9 ? 2 : w + 1; }
  const r = sum % 11;
  return r < 2 ? 0 : 11 - r;
}

/** Interpreta uma chave de acesso de 44 dígitos: UF, AAMM, CNPJ, modelo, série, número. */
export function parseAccessKey(raw: string | null | undefined): AccessKey | null {
  const key = (raw ?? "").replace(/\D/g, "");
  if (key.length !== 44) return null;
  const valid = accessKeyDV(key.slice(0, 43)) === Number(key[43]);
  return {
    key, valid, uf: key.slice(0, 2), year: 2000 + Number(key.slice(2, 4)), month: Number(key.slice(4, 6)),
    cnpj: key.slice(6, 20), model: key.slice(20, 22), series: String(Number(key.slice(22, 25))), number: String(Number(key.slice(25, 34))),
  };
}

/** Extrai a chave do conteúdo do QR Code da NFC-e (URL de consulta com p=CHAVE|...). */
export function keyFromQr(text: string | null | undefined): string | null {
  const t = text ?? "";
  const m = t.match(/[?&](?:p|chNFe)=(\d{44})/) ?? t.match(/(?<!\d)(\d{44})(?!\d)/);
  return m ? m[1] : null;
}

/** Valida CNPJ, inclusive o formato alfanumérico (letras nas 12 primeiras posições, valor = código ASCII − 48). */
export function isValidCnpj(raw: string | null | undefined): boolean {
  const c = (raw ?? "").toUpperCase().replace(/[^0-9A-Z]/g, "");
  if (!/^[0-9A-Z]{12}\d{2}$/.test(c) || /^(\d)\1{13}$/.test(c)) return false;
  const val = (ch: string) => ch.charCodeAt(0) - 48;
  const dv = (base: string) => {
    const weights = base.length === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const s = base.split("").reduce((t, ch, i) => t + val(ch) * weights[i], 0) % 11;
    return s < 2 ? 0 : 11 - s;
  };
  const d1 = dv(c.slice(0, 12));
  const d2 = dv(c.slice(0, 12) + d1);
  return c.endsWith(`${d1}${d2}`);
}

export const formatCnpj = (c: string) => (c.length === 14 ? `${c.slice(0, 2)}.${c.slice(2, 5)}.${c.slice(5, 8)}/${c.slice(8, 12)}-${c.slice(12)}` : c);

export type Confidence = "high" | "medium" | "low";
export const PAYMENT_KEYS = ["cash", "pix", "debit", "credit", "boleto", "transfer", "app", "other"] as const;
export type PaymentKey = (typeof PAYMENT_KEYS)[number];

/** O que o modelo de visão devolve (formato pedido no esquema estruturado). */
export interface RawExtraction {
  is_financial_document: boolean;
  document_type: string | null;
  merchant_name: string | null;
  cnpj: string | null;
  date: string | null;
  time: string | null;
  total: number | null;
  discount: number | null;
  taxes: number | null;
  number: string | null;
  series: string | null;
  access_key: string | null;
  payment_method: string | null;
  installments: number | null;
  items: { description: string; quantity: number | null; unit_price: number | null; total: number | null }[];
  category: string | null;
  confidence: { total: Confidence; date: Confidence; merchant: Confidence };
  /** o que o documento representa (opcional: leituras antigas não têm) */
  movement?: Movement | null;
  due_date?: string | null;
  payer_name?: string | null;
  payee_name?: string | null;
}

/** purchase = compra/despesa · bill = boleto/fatura a pagar · income = recebimento · transfer = comprovante de Pix/TED · statement = extrato · none = sem movimentação */
export type Movement = "purchase" | "bill" | "income" | "transfer" | "statement" | "none";
export const MOVEMENTS: Movement[] = ["purchase", "bill", "income", "transfer", "statement", "none"];

export interface DocSuggestion {
  amountCents: number | null;
  date: string | null;
  time: string | null;
  merchant: string | null;
  cnpj: string | null;
  number: string | null;
  series: string | null;
  accessKey: string | null;
  documentType: string | null;
  paymentMethod: PaymentKey | null;
  installments: number | null;
  discountCents: number | null;
  taxesCents: number | null;
  items: { description: string; quantity: number | null; unitCents: number | null; totalCents: number | null }[];
  categoryName: string | null;
  movement: Movement;
  dueDate: string | null;
  payer: string | null;
  payee: string | null;
  low: string[];          // campos que o usuário deve conferir com atenção
  warnings: string[];     // avisos em linguagem simples
}

const cents = (v: number | null | undefined) => (typeof v === "number" && Number.isFinite(v) && v > 0 && v < 10_000_000 ? Math.round(v * 100) : null);
const isISO = (d: string | null | undefined) => !!d && /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d + "T12:00:00Z"));
const addDays = (d: string, n: number) => new Date(Date.parse(d + "T12:00:00Z") + n * 86400000).toISOString().slice(0, 10);
const tidy = (s: string | null | undefined, max = 80) => (s ?? "").replace(/\s+/g, " ").trim().slice(0, max) || null;

/**
 * Valida e normaliza a leitura da IA. Regras:
 * - valor total precisa ser positivo e plausível; soma dos itens divergente → baixa confiança;
 * - data no futuro (além de amanhã) ou com mais de 5 anos → descartada;
 * - CNPJ inválido → descartado; chave com dígito verificador errado → descartada;
 * - chave do QR Code (quando houver) prevalece e confere CNPJ/número/mês lidos pela IA.
 */
export function normalizeExtraction(raw: RawExtraction, ctx: { today: string; categoryNames: string[]; qrKey?: string | null }): DocSuggestion {
  const low = new Set<string>(), warnings: string[] = [];
  if (!raw.is_financial_document) warnings.push("O arquivo não parece ser uma nota, recibo ou comprovante. Confira tudo antes de salvar.");

  const amountCents = cents(raw.total);
  if (!amountCents) { low.add("amount"); warnings.push("Não consegui identificar o valor total."); }
  else if (raw.confidence?.total !== "high") low.add("amount");

  const items = (raw.items ?? []).slice(0, 40).map((i) => ({ description: tidy(i.description, 80) ?? "Item", quantity: typeof i.quantity === "number" && i.quantity > 0 ? i.quantity : null, unitCents: cents(i.unit_price), totalCents: cents(i.total) }));
  const itemsSum = items.reduce((t, i) => t + (i.totalCents ?? 0), 0);
  const discountCents = cents(raw.discount), taxesCents = cents(raw.taxes);
  if (amountCents && items.length >= 2 && itemsSum > 0) {
    const expected = itemsSum - (discountCents ?? 0);
    if (Math.abs(expected - amountCents) > Math.max(5, amountCents * 0.02)) { low.add("amount"); warnings.push("A soma dos itens não bate com o total. Confira o valor."); }
  }

  let date = isISO(raw.date) ? raw.date : null;
  if (date && (date > addDays(ctx.today, 1) || date < addDays(ctx.today, -365 * 5))) { date = null; warnings.push("A data lida não parece válida."); }
  if (!date) low.add("date"); else if (raw.confidence?.date !== "high") low.add("date");

  let cnpj = (raw.cnpj ?? "").toUpperCase().replace(/[^0-9A-Z]/g, "") || null;
  if (cnpj && !isValidCnpj(cnpj)) cnpj = null;

  // Chave de acesso: QR Code (mais confiável) ou impressa no documento, sempre com dígito verificador válido
  const qr = parseAccessKey(ctx.qrKey);
  const printed = parseAccessKey(raw.access_key);
  const key = qr?.valid ? qr : printed?.valid ? printed : null;
  if (!key && raw.access_key) warnings.push("A chave de acesso lida é inválida e foi ignorada.");
  let number = tidy(raw.number, 12), series = tidy(raw.series, 5);
  if (key) {
    if (cnpj && cnpj !== key.cnpj) warnings.push("O CNPJ lido difere do CNPJ da chave de acesso; usei o da chave.");
    cnpj = key.cnpj; number = key.number; series = key.series;
    if (date) {
      const [y, m] = date.split("-").map(Number);
      if (y !== key.year || m !== key.month) { low.add("date"); warnings.push("A data lida não confere com o mês da chave de acesso."); }
    }
  }

  const merchant = tidy(raw.merchant_name, 80);
  if (!merchant || raw.confidence?.merchant === "low") low.add("description");

  const pm = PAYMENT_KEYS.includes(raw.payment_method as PaymentKey) ? (raw.payment_method as PaymentKey) : null;
  if (!pm) low.add("payment");
  const installments = typeof raw.installments === "number" && raw.installments >= 2 && raw.installments <= 48 ? Math.round(raw.installments) : null;
  const categoryName = raw.category && ctx.categoryNames.includes(raw.category) ? raw.category : null;
  if (!categoryName) low.add("category");

  const movement: Movement = !raw.is_financial_document ? "none" : MOVEMENTS.includes(raw.movement as Movement) ? (raw.movement as Movement)
    : raw.document_type === "boleto" || raw.document_type === "fatura" ? "bill" : "purchase";
  // vencimento pode estar no futuro (boleto/fatura), mas não além de 2 anos
  let dueDate = isISO(raw.due_date) ? raw.due_date! : null;
  if (dueDate && (dueDate > addDays(ctx.today, 730) || dueDate < addDays(ctx.today, -365 * 2))) dueDate = null;
  if (movement === "bill" && !dueDate) low.add("date");

  return {
    amountCents, date, time: /^\d{2}:\d{2}/.test(raw.time ?? "") ? raw.time!.slice(0, 5) : null, merchant, cnpj, number, series,
    accessKey: key?.key ?? null, documentType: tidy(raw.document_type, 20), paymentMethod: pm, installments, discountCents, taxesCents,
    items, categoryName, movement, dueDate, payer: tidy(raw.payer_name, 80), payee: tidy(raw.payee_name, 80), low: [...low], warnings,
  };
}

export type Classification = "expense" | "income" | "payment" | "transfer" | "existing" | "none";
const nameKey = (s: string | null | undefined) => (s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z\s]/g, " ").split(/\s+/).filter((w) => w.length > 2);
/** O nome do titular aparece no outro nome? (compara palavras; nenhum dado sai do servidor) */
export function sameOwner(name: string | null | undefined, owners: string[]): boolean {
  const n = new Set(nameKey(name));
  if (!n.size) return false;
  return owners.some((o) => { const w = nameKey(o); return w.length > 0 && w.filter((x) => n.has(x)).length >= Math.min(2, w.length); });
}

/**
 * O que o documento representa para ESTE usuário. Comprovante de Pix/TED: se o recebedor é o titular, é receita;
 * se pagador e recebedor são o titular, é transferência entre contas; caso contrário, despesa (tipo incerto).
 * “existing” = comprovante de algo que já está lançado (decidido pelo servidor ao achar a correspondência).
 */
export function classifyDocument(s: Pick<DocSuggestion, "movement" | "payer" | "payee">, ctx: { owners: string[]; matchesExisting: boolean }): { classification: Classification; typeLow: boolean } {
  if (s.movement === "none" || s.movement === "statement") return { classification: "none", typeLow: false };
  if (s.movement === "transfer") {
    const payerMe = sameOwner(s.payer, ctx.owners), payeeMe = sameOwner(s.payee, ctx.owners);
    if (payerMe && payeeMe) return { classification: "transfer", typeLow: false };
    if (ctx.matchesExisting) return { classification: "existing", typeLow: false };
    if (payeeMe && !payerMe) return { classification: "income", typeLow: false };
    return { classification: "expense", typeLow: !payerMe };
  }
  if (ctx.matchesExisting) return { classification: "existing", typeLow: false };
  if (s.movement === "income") return { classification: "income", typeLow: false };
  if (s.movement === "bill") return { classification: "payment", typeLow: false };
  return { classification: "expense", typeLow: false };
}

/** Resumo dos itens para as observações do lançamento (editável pelo usuário). */
export function itemsNote(items: DocSuggestion["items"], max = 8): string {
  if (!items.length) return "";
  const names = items.slice(0, max).map((i) => i.description);
  return `Itens: ${names.join(", ")}${items.length > max ? ` e mais ${items.length - max}` : ""}.`;
}
