import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { createClient } from "../supabase/server";
import { errorKind, logEvent } from "../log";

/**
 * A IA generativa é OPCIONAL. Sem ANTHROPIC_API_KEY, a plataforma usa o
 * interpretador determinístico e o motor de regras — e informa isso na interface.
 */
export const aiEnabled = () => Boolean(process.env.ANTHROPIC_API_KEY);

let client: Anthropic | null = null;
export function claude() {
  if (!aiEnabled()) return null;
  // Tempo máximo por chamada e no máximo 1 nova tentativa: o usuário nunca fica preso e o custo de falhas é limitado.
  client ??= new Anthropic({ timeout: 25_000, maxRetries: 1 });
  return client;
}

/**
 * Modelo da IA generativa. Padrão: Claude Haiku 5.5 (custo baixo, adequado para
 * interpretar lançamentos e responder com base no resumo financeiro calculado).
 * Para mais qualidade, defina AI_MODEL=claude-sonnet-5-5 ou claude-opus-5-5 na Vercel.
 */
export const MODEL = process.env.AI_MODEL?.trim() || "claude-haiku-5-5";
/** Fallback no servidor em caso de recusa: disponível em Opus/Sonnet/Fable, não no Haiku. */
export const FALLBACK: { betas?: Anthropic.Beta.AnthropicBeta[]; fallbacks?: "default" } = /haiku/.test(MODEL)
  ? {}
  : { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" };

export function textOf(msg: Anthropic.Beta.BetaMessage): string {
  return msg.content.map((b) => (b.type === "text" ? b.text : "")).join("").trim();
}

/** Limite diário de chamadas à IA generativa por usuário (controle de custo). Padrão: 30. */
export const AI_DAILY_LIMIT = Math.max(0, Number(process.env.AI_DAILY_LIMIT ?? 30) || 0);

/** Consome 1 unidade da cota diária do usuário no banco. Retorna false se o limite foi atingido. */
export async function consumeQuota(): Promise<boolean> {
  const sb = await createClient();
  const { data, error } = await sb.rpc("consume_ai_quota", { p_limit: AI_DAILY_LIMIT });
  if (error) { logEvent("error", "ai.quota_error", { code: error.code }); return false; }
  if (data !== true) logEvent("info", "ai.quota_reached", { limit: AI_DAILY_LIMIT });
  return data === true;
}

/** Registra consumo de tokens (somente contagens) para acompanhar custo por usuário/dia. */
export async function recordUsage(feature: "interpret" | "assistant" | "document", msg: Anthropic.Beta.BetaMessage, ms: number) {
  const input = (msg.usage.input_tokens ?? 0) + (msg.usage.cache_read_input_tokens ?? 0) + (msg.usage.cache_creation_input_tokens ?? 0);
  const output = msg.usage.output_tokens ?? 0;
  logEvent("info", "ai.call", { feature, model: msg.model, stop: msg.stop_reason ?? null, input, output, ms });
  try {
    const sb = await createClient();
    await sb.rpc("record_ai_tokens", { p_in: input, p_out: output });
  } catch { /* telemetria nunca derruba a resposta */ }
}

/** Log de falha da IA sem conteúdo (tipo/status do erro apenas). */
/**
 * Log de falha da IA sem conteúdo do usuário: classe, status HTTP, tipo do erro da API e a mensagem
 * da própria API (que descreve o pedido, ex. "maxItems is not supported", nunca o documento).
 * Devolve um código curto para registrar no item (ex.: "IA 400 invalid_request_error").
 */
export function logAiFailure(feature: "interpret" | "assistant" | "document", e: unknown): string | null {
  if (e instanceof Anthropic.APIError) {
    const body = (e.error ?? {}) as { error?: { type?: string; message?: string } };
    const type = body.error?.type ?? null;
    const apiMessage = (body.error?.message ?? "").slice(0, 300) || null;
    logEvent(e.status === 429 || (e.status ?? 0) >= 500 ? "warn" : "error", "ai.failure", { feature, error: e.constructor.name, status: e.status ?? null, type, apiMessage });
    return `IA ${e.status ?? "?"}${type ? ` ${type}` : ""}`;
  }
  const k = errorKind(e);
  logEvent("error", "ai.failure", { feature, ...k });
  return k.error ? `IA ${k.error}` : null;
}
