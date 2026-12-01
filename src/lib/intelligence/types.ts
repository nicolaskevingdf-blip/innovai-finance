import type { Classification, DocSuggestion } from "../fiscal";
import type { SuggestionSource } from "./categorize";
import type { StatementLine } from "./statement";

export type InboxKind = "document" | "text" | "voice" | "statement";
export type InboxStatus = "pending" | "processing" | "ready" | "confirmed" | "discarded" | "error";

export const STATUS_LABEL: Record<InboxStatus, string> = {
  pending: "Aguardando análise", processing: "Processando", ready: "Pronto para revisão",
  confirmed: "Confirmado", discarded: "Descartado", error: "Erro no processamento",
};
export const KIND_LABEL: Record<InboxKind, string> = { document: "Documento", text: "Texto", voice: "Áudio (transcrito)", statement: "Extrato" };
export const CLASS_LABEL: Record<Classification, string> = {
  expense: "Despesa", income: "Receita", payment: "Conta a pagar", transfer: "Transferência", existing: "Comprovante de lançamento existente", none: "Sem movimentação financeira",
};
export const SOURCE_LABEL: Record<SuggestionSource, string> = { regra: "sua regra", historico: "seu histórico", ia: "IA", "palavra-chave": "palavras-chave" };

export interface Duplicate {
  kind: "arquivo" | "chave" | "nota" | "valor";
  when: string;
  description: string | null;
  txId: string | null;
  amountCents?: number | null;
  date?: string | null;
}

/** Lançamento preparado para revisão. Nada disso está registrado até o usuário confirmar. */
export interface EntryDraft {
  type: "income" | "expense" | "transfer" | null;
  amountCents: number | null;
  date: string | null;
  description: string;
  categoryId: string | null;
  category: { source: SuggestionSource | null; reason: string | null; confidence: "high" | "medium" | "low"; ruleId: string | null; historyCount: number } | null;
  accountId: string | null;
  cardId: string | null;
  contactId: string | null;
  paymentMethod: string | null;
  installments: number | null;
  /** o valor é o total (padrão) ou o de cada parcela ("3x de 60") */
  amountMode?: "total" | "parcela";
  status: "paid" | "pending";
  dueDate: string | null;
  notes: string;
  /** campos de leitura incerta (destacados) e campos que faltam (pedidos ao usuário) */
  low: string[];
  missing: string[];
  warnings: string[];
  classification: Classification;
  /** base para aprender: texto do estabelecimento e CNPJ */
  ruleText: string | null;
  ruleCnpj: string | null;
  doc: DocSuggestion | null;
  duplicates: Duplicate[];
  engine: "local" | "claude" | "cache" | "none";
}

export interface StatementDraft {
  accountId: string;
  format: "ofx" | "csv";
  bank: string | null;
  period: { from: string; to: string } | null;
  skipped: number;
  fileName: string;
  lines: StatementLine[];
}

export interface InboxRow {
  id: string;
  kind: InboxKind;
  status: InboxStatus;
  input_text: string | null;
  classification: Classification | null;
  title: string | null;
  amount: number | null;
  occurred_on: string | null;
  confidence: "high" | "medium" | "low" | null;
  engine: string | null;
  suggestion: EntryDraft | StatementDraft | null;
  error: string | null;
  transaction_id: string | null;
  confirmed_count: number | null;
  received_at: string;
  processed_at: string | null;
  confirmed_at: string | null;
  created_by: string;
}

export const isStatement = (s: InboxRow["suggestion"]): s is StatementDraft => !!s && "lines" in s;

/** Confiança geral de um rascunho: o pior entre valor, data e tipo. */
export function draftConfidence(d: EntryDraft): "high" | "medium" | "low" {
  if (d.missing.length || !d.amountCents || !d.type) return "low";
  if (d.low.some((k) => ["amount", "date", "type"].includes(k))) return "medium";
  return d.low.length > 2 ? "medium" : "high";
}
