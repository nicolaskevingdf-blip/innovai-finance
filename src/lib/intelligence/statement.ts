/**
 * Extratos bancários (OFX e CSV) e conciliação — funções puras e determinísticas, sem IA (custo zero).
 * Nada é importado aqui: o resultado é uma proposta que o usuário revisa linha a linha.
 */
import { merchantKey } from "./categorize";

export interface StatementLine {
  id: string;            // FITID do OFX ou impressão digital da linha do CSV
  date: string;          // YYYY-MM-DD
  amount: number;        // centavos, com sinal: + entrada, − saída
  description: string;
  hint: "transfer" | "card_payment" | null;
}
export interface ParsedStatement {
  format: "ofx" | "csv";
  lines: StatementLine[];
  skipped: number;       // linhas que não puderam ser lidas (data/valor inválidos)
  period: { from: string; to: string } | null;
  bank: string | null;
}

const pad = (n: number) => String(n).padStart(2, "0");
const validISO = (y: number, m: number, d: number) => {
  if (y < 1990 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const s = `${y}-${pad(m)}-${pad(d)}`;
  const t = new Date(s + "T12:00:00Z");
  return t.getUTCDate() === d ? s : null;
};

/** Converte texto de valor brasileiro ou internacional em centavos: "-1.234,56", "1234.56", "R$ 85,00", "(85,00)". */
export function parseAmount(raw: string): number | null {
  let s = raw.trim().replace(/\s|R\$/gi, "");
  if (!s) return null;
  let neg = false;
  if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1); }
  if (s.endsWith("-")) { neg = true; s = s.slice(0, -1); }
  if (s.startsWith("-")) { neg = !neg; s = s.slice(1); } else if (s.startsWith("+")) s = s.slice(1);
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s) || /^\d+,\d{1,2}$/.test(s)) s = s.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, "");
  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  const v = Math.round(Number(s) * 100);
  return Number.isFinite(v) ? (neg ? -v : v) : null;
}

export function parseDate(raw: string): string | null {
  const s = raw.trim();
  let m = s.match(/^(\d{4})-?(\d{2})-?(\d{2})/);
  if (m) return validISO(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/);
  if (m) return validISO(m[3].length === 2 ? 2000 + +m[3] : +m[3], +m[2], +m[1]);
  return null;
}

const TRANSFER = /\b(transf|transferencia|ted|doc\b|aplicac|aplic\b|resgate|poupanca|entre contas|mesma titularidade|invest)/;
const CARD_PAY = /\b(pagamento (de )?fatura|pgto fatura|pag fatura|pagto cartao|pagamento cartao|fatura cartao)/;
export function hintFor(description: string, trnType?: string): StatementLine["hint"] {
  const d = description.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  if (CARD_PAY.test(d)) return "card_payment";
  if (trnType === "XFER" || TRANSFER.test(d)) return "transfer";
  return null;
}

/** Decodifica bytes do arquivo (UTF-8 ou Windows-1252, comum em OFX de bancos brasileiros). */
export function decodeText(bytes: Uint8Array): string {
  const utf = new TextDecoder("utf-8").decode(bytes);
  if (!utf.includes("�")) return utf.replace(/^﻿/, "");
  return new TextDecoder("windows-1252").decode(bytes);
}

export function detectFormat(text: string): "ofx" | "csv" | null {
  if (/<OFX>|OFXHEADER|<STMTTRN>/i.test(text.slice(0, 5000)) || /<STMTTRN>/i.test(text)) return "ofx";
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  if (lines.length >= 2 && lines.slice(0, 5).some((l) => /[;,\t]/.test(l))) return "csv";
  return null;
}

function finish(format: "ofx" | "csv", lines: StatementLine[], skipped: number, bank: string | null): ParsedStatement {
  const dates = lines.map((l) => l.date).sort();
  return { format, lines, skipped, bank, period: dates.length ? { from: dates[0], to: dates[dates.length - 1] } : null };
}

export function parseOFX(text: string): ParsedStatement {
  const tag = (block: string, name: string) => block.match(new RegExp(`<${name}>([^<\\r\\n]*)`, "i"))?.[1]?.trim() ?? "";
  const blocks = text.split(/<STMTTRN>/i).slice(1).map((b) => b.split(/<\/STMTTRN>/i)[0]);
  const out: StatementLine[] = [];
  let skipped = 0;
  const seen = new Map<string, number>();
  for (const b of blocks) {
    const date = parseDate(tag(b, "DTPOSTED"));
    const amtRaw = tag(b, "TRNAMT");
    const amount = amtRaw ? Math.round(Number(amtRaw.replace(",", ".")) * 100) : NaN;
    const description = (tag(b, "MEMO") || tag(b, "NAME") || "Movimentação").replace(/\s+/g, " ").slice(0, 140);
    if (!date || !Number.isFinite(amount) || amount === 0) { skipped++; continue; }
    let fitid = tag(b, "FITID");
    if (!fitid) fitid = `${date}:${amount}:${merchantKey(description)}`;
    const n = (seen.get(fitid) ?? 0) + 1; seen.set(fitid, n);
    out.push({ id: `ofx:${fitid}${n > 1 ? `#${n}` : ""}`.slice(0, 120), date, amount, description, hint: hintFor(description, tag(b, "TRNTYPE").toUpperCase()) });
  }
  const bank = tag(text, "ORG") || tag(text, "BANKID") || null;
  return finish("ofx", out, skipped, bank);
}

function splitCsvLine(line: string, sep: string): string[] {
  const out: string[] = []; let cur = "", q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') { if (q && line[i + 1] === '"') { cur += '"'; i++; } else q = !q; }
    else if (ch === sep && !q) { out.push(cur); cur = ""; }
    else cur += ch;
  }
  out.push(cur);
  return out.map((c) => c.trim());
}

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

export function parseCSV(text: string): ParsedStatement {
  const rows = text.split(/\r?\n/).filter((l) => l.trim());
  const first = rows.slice(0, 5).join("\n");
  const sep = [";", "\t", ","].map((s) => [s, (first.match(new RegExp(s === "\t" ? "\t" : `\\${s}`, "g")) ?? []).length] as const).sort((a, b) => b[1] - a[1])[0][0];
  // cabeçalho: primeira linha (até a 10ª) com uma coluna de data e uma de valor
  let h = -1, col = { date: -1, desc: -1, amount: -1, credit: -1, debit: -1, type: -1 };
  for (let i = 0; i < Math.min(rows.length, 10) && h < 0; i++) {
    const cells = splitCsvLine(rows[i], sep).map(norm);
    const find = (re: RegExp) => cells.findIndex((c) => re.test(c));
    const c = {
      date: find(/^(data|date|dt)\b|data (do )?lanc|data mov/),
      desc: find(/descri|histor|lancamento$|estabelec|title|memo|detalhe|identifica/),
      amount: find(/^(valor|amount|quantia|montante)\b|valor \(r\$\)|^valor/),
      credit: find(/^(credito|entrada|entradas)\b/),
      debit: find(/^(debito|saida|saidas)\b/),
      type: find(/^(tipo|natureza|d\/c|c\/d)$/),
    };
    if (c.date >= 0 && (c.amount >= 0 || c.credit >= 0 || c.debit >= 0)) { h = i; col = c; }
  }
  const out: StatementLine[] = [];
  let skipped = 0;
  if (h < 0) return finish("csv", out, rows.length, null);
  if (col.desc === col.date || col.desc === col.amount) col.desc = -1;
  const seen = new Map<string, number>();
  for (const row of rows.slice(h + 1)) {
    const cells = splitCsvLine(row, sep);
    const date = parseDate(cells[col.date] ?? "");
    let amount: number | null = null;
    if (col.amount >= 0) {
      amount = parseAmount(cells[col.amount] ?? "");
      const t = col.type >= 0 ? norm(cells[col.type] ?? "") : "";
      if (amount !== null && amount > 0 && /^(d|debito|saida)$/.test(t)) amount = -amount;
    } else {
      const cr = parseAmount(cells[col.credit] ?? "") ?? 0, db = parseAmount(cells[col.debit] ?? "") ?? 0;
      amount = cr ? Math.abs(cr) : db ? -Math.abs(db) : null;
    }
    const description = (col.desc >= 0 ? cells[col.desc] : cells.find((c, i) => i !== col.date && i !== col.amount && c && parseAmount(c) === null)) ?? "";
    if (!date || amount === null || amount === 0) { skipped++; continue; }
    const desc = description.replace(/\s+/g, " ").trim().slice(0, 140) || "Movimentação";
    const fp = `${date}:${amount}:${merchantKey(desc)}`;
    const n = (seen.get(fp) ?? 0) + 1; seen.set(fp, n);
    out.push({ id: `csv:${fp}:${n}`.slice(0, 120), date, amount, description: desc, hint: hintFor(desc) });
  }
  return finish("csv", out, skipped, null);
}

export function parseStatement(text: string): ParsedStatement | null {
  const f = detectFormat(text);
  return f === "ofx" ? parseOFX(text) : f === "csv" ? parseCSV(text) : null;
}

// ---------------------------------------------------------------- conciliação

export interface LedgerTx {
  id: string;
  type: string;
  status: string;
  amount: number;       // centavos, positivo
  date: string;
  description: string;
  account_id: string | null;
  to_account_id: string | null;
  external_id: string | null;
}
export type MatchStatus = "imported" | "existing" | "pending_match" | "date_diff" | "amount_diff" | "possible_dup" | "new";
export interface ReconciledLine extends StatementLine {
  status: MatchStatus;
  matchId: string | null;
  matchDescription: string | null;
  matchAmount: number | null;
  matchDate: string | null;
  decision: "create" | "link" | "settle" | "skip";
  note: string | null;
}

const days = (a: string, b: string) => Math.abs(Date.parse(a + "T12:00:00Z") - Date.parse(b + "T12:00:00Z")) / 86400000;

/**
 * Compara cada linha do extrato com os lançamentos existentes da conta.
 *  - imported:     a mesma linha (FITID/impressão digital) já foi importada → ignorar.
 *  - existing:     mesmo valor e sentido, até 3 dias de diferença → já registrado (vincular, não cria nada).
 *  - pending_match: corresponde a uma conta pendente → sugerir dar baixa (não duplica a despesa).
 *  - date_diff:    mesmo valor, 4 a 10 dias de diferença → conferir.
 *  - amount_diff:  mesmo estabelecimento e data próxima, valor diferente → conferir.
 *  - possible_dup: linha repetida dentro do próprio arquivo → conferir.
 *  - new:          sem correspondência → sugerir criar.
 * Transferências e pagamentos de fatura nunca viram receita/despesa por padrão.
 */
export function reconcile(lines: StatementLine[], ledger: LedgerTx[], accountId: string): ReconciledLine[] {
  const used = new Set<string>();
  const imported = new Set(ledger.filter((t) => t.external_id).map((t) => t.external_id!));
  const live = ledger.filter((t) => t.status !== "canceled");
  const inSeen = new Map<string, number>();
  const sorted = [...lines].sort((a, b) => a.date.localeCompare(b.date));
  return sorted.map((l) => {
    const base = { ...l, matchId: null, matchDescription: null, matchAmount: null, matchDate: null, note: null } as ReconciledLine;
    if (imported.has(l.id)) return { ...base, status: "imported", decision: "skip", note: "Linha já importada antes." };
    const inflow = l.amount > 0, abs = Math.abs(l.amount);
    const sameDir = (t: LedgerTx) => inflow
      ? (t.type === "income" && (t.account_id === accountId || (t.status === "pending" && !t.account_id))) || (t.type === "refund" && t.account_id === accountId) || (t.type === "transfer" && t.to_account_id === accountId)
      : (["expense", "card_payment"].includes(t.type) && (t.account_id === accountId || (t.status === "pending" && !t.account_id && t.type === "expense"))) || (t.type === "transfer" && t.account_id === accountId);
    const cands = live.filter((t) => !used.has(t.id) && sameDir(t));
    const key = merchantKey(l.description);
    const pick = (list: LedgerTx[]) => list.sort((a, b) => days(a.date, l.date) - days(b.date, l.date) || Number(merchantKey(b.description) === key) - Number(merchantKey(a.description) === key))[0];
    const take = (t: LedgerTx, status: MatchStatus, decision: ReconciledLine["decision"], note: string | null): ReconciledLine => {
      used.add(t.id);
      return { ...base, status, decision, note, matchId: t.id, matchDescription: t.description, matchAmount: t.amount, matchDate: t.date };
    };

    const exact = pick(cands.filter((t) => t.amount === abs && days(t.date, l.date) <= 3 && t.status !== "pending"));
    if (exact) return take(exact, "existing", "link", null);
    const pend = pick(cands.filter((t) => t.amount === abs && t.status === "pending" && days(t.date, l.date) <= 10));
    if (pend) return take(pend, "pending_match", "settle", "Corresponde a uma conta em aberto: dar baixa evita lançar duas vezes.");
    const near = pick(cands.filter((t) => t.amount === abs && days(t.date, l.date) <= 10));
    if (near) return take(near, "date_diff", "skip", `Mesmo valor registrado em outra data.`);
    const similar = key ? pick(cands.filter((t) => merchantKey(t.description) === key && days(t.date, l.date) <= 3 && Math.abs(t.amount - abs) <= Math.max(abs, t.amount) * 0.3)) : undefined;
    if (similar) return take(similar, "amount_diff", "skip", "Mesmo estabelecimento em data próxima, mas com valor diferente.");

    const fp = `${l.date}:${l.amount}:${key}`;
    const n = (inSeen.get(fp) ?? 0) + 1; inSeen.set(fp, n);
    if (n > 1) return { ...base, status: "possible_dup", decision: "skip", note: "Linha igual a outra deste extrato. Confira se não é repetida." };
    if (l.hint === "card_payment") return { ...base, status: "new", decision: "skip", note: "Parece pagamento de fatura de cartão. Registre pelo cartão para não contar a despesa duas vezes." };
    if (l.hint === "transfer") return { ...base, status: "new", decision: "skip", note: "Parece transferência ou aplicação: não é receita nem despesa. Registre como transferência se quiser." };
    return { ...base, status: "new", decision: "create" };
  });
}

export function reconcileSummary(rows: ReconciledLine[]) {
  const c = (s: MatchStatus) => rows.filter((r) => r.status === s).length;
  return { total: rows.length, new: c("new"), existing: c("existing"), pending: c("pending_match"), imported: c("imported"), review: c("date_diff") + c("amount_diff") + c("possible_dup") };
}
