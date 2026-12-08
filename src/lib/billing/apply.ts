import "server-only";
import { createClient } from "@supabase/supabase-js";
import { supabaseEnv } from "../supabase/server";
import { errorKind, logEvent } from "../log";
import { getPayment, parseRef } from "./mercadopago";

/**
 * Relê o pagamento na API do Mercado Pago e aplica no banco (função protegida por segredo do servidor).
 * Usado pela notificação (webhook) e pelo retorno do checkout. Idempotente.
 */
export async function processPayment(paymentId: string): Promise<{ result: string; ws?: string }> {
  if (!/^\d{1,20}$/.test(paymentId)) return { result: "invalid_id" };
  const secret = process.env.BILLING_DB_SECRET;
  if (!secret) return { result: "disabled" };
  let p;
  try { p = await getPayment(paymentId); } catch (e) { logEvent("warn", "billing_fetch_failed", errorKind(e)); return { result: "fetch_failed" }; }
  const ref = parseRef(p.external_reference);
  if (!ref || (p.currency_id && p.currency_id !== "BRL")) return { result: "ignored" };
  const { url, key } = supabaseEnv();
  const sb = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await sb.rpc("billing_apply_payment", {
    p_secret: secret, p_payment_id: String(p.id), p_status: p.status, p_ws: ref.ws, p_plan: ref.plan, p_cycle: ref.cycle,
    p_amount: p.transaction_amount, p_status_detail: p.status_detail ?? null, p_method: p.payment_type_id ?? null,
  });
  // P0001 = regra de negócio (valor, plano ou ambiente inválido): definitivo, não adianta reenviar
  if (error?.code === "P0001") { logEvent("warn", "billing_payment_refused", { status: p.status }); return { result: "refused", ws: ref.ws }; }
  if (error) { logEvent("error", "billing_apply_failed", { code: error.code }); return { result: "apply_failed", ws: ref.ws }; }
  logEvent("info", "billing_payment", { result: String(data), status: p.status });
  return { result: String(data), ws: ref.ws };
}
