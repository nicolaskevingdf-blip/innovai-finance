import { createHmac, timingSafeEqual } from "node:crypto";
import type { Cycle } from "../plans";

/**
 * Integração mínima com o Mercado Pago (Checkout Pro, pagamento avulso por período).
 * Nunca confiamos no corpo da notificação: o pagamento é sempre relido na API com o nosso token.
 */
const API = () => (process.env.MERCADOPAGO_API_URL || "https://api.mercadopago.com").replace(/\/$/, "");
const token = () => process.env.MERCADOPAGO_ACCESS_TOKEN;

export const billingEnabled = () => !!token() && !!process.env.BILLING_DB_SECRET;

/** Referência gravada no pagamento: identifica ambiente, plano e ciclo. */
export function buildRef(ws: string, plan: string, cycle: Cycle) { return `inv1:${ws}:${plan}:${cycle}`; }
export function parseRef(ref: string | null | undefined): { ws: string; plan: string; cycle: Cycle } | null {
  const m = /^inv1:([0-9a-f-]{36}):([a-z_]{3,40}):(month|year)$/.exec(ref ?? "");
  return m ? { ws: m[1], plan: m[2], cycle: m[3] as Cycle } : null;
}

async function mp<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API()}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token()}`, "Content-Type": "application/json", ...(init?.headers ?? {}) },
    signal: AbortSignal.timeout(15000),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`mercadopago_${res.status}`);
  return (await res.json()) as T;
}

export async function createCheckout(o: { ws: string; plan: string; planName: string; cycle: Cycle; amount: number; payerEmail?: string; returnUrl: string; notifyUrl?: string }) {
  const body = {
    items: [{ id: o.plan, title: `Innovai Finance · ${o.planName} · ${o.cycle === "year" ? "1 ano" : "1 mês"}`, quantity: 1, unit_price: o.amount, currency_id: "BRL" }],
    payer: o.payerEmail ? { email: o.payerEmail } : undefined,
    external_reference: buildRef(o.ws, o.plan, o.cycle),
    back_urls: { success: o.returnUrl, pending: o.returnUrl, failure: o.returnUrl },
    auto_return: o.returnUrl.startsWith("https://") ? "approved" : undefined,
    notification_url: o.notifyUrl?.startsWith("https://") ? o.notifyUrl : undefined,
    statement_descriptor: "INNOVAI",
    payment_methods: { installments: o.cycle === "year" ? 12 : 1 },
  };
  const r = await mp<{ id: string; init_point: string; sandbox_init_point?: string }>("/checkout/preferences", { method: "POST", body: JSON.stringify(body) });
  return process.env.MERCADOPAGO_SANDBOX === "1" && r.sandbox_init_point ? r.sandbox_init_point : r.init_point;
}

export interface MpPayment { id: number | string; status: string; status_detail?: string; transaction_amount: number; external_reference?: string | null; payment_type_id?: string; currency_id?: string }
export const getPayment = (id: string) => mp<MpPayment>(`/v1/payments/${encodeURIComponent(id)}`);

/** Valida o cabeçalho x-signature das notificações (quando MERCADOPAGO_WEBHOOK_SECRET está configurado). */
export function verifySignature(o: { signature: string | null; requestId: string | null; dataId: string; secret: string }): boolean {
  if (!o.signature) return false;
  const parts = Object.fromEntries(o.signature.split(",").map((p) => p.trim().split("=", 2) as [string, string]));
  if (!parts.ts || !parts.v1) return false;
  const id = /^[a-z0-9]+$/i.test(o.dataId) ? o.dataId.toLowerCase() : o.dataId;
  const manifest = `id:${id};${o.requestId ? `request-id:${o.requestId};` : ""}ts:${parts.ts};`;
  const expected = createHmac("sha256", o.secret).update(manifest).digest("hex");
  const a = Buffer.from(expected), b = Buffer.from(parts.v1);
  return a.length === b.length && timingSafeEqual(a, b);
}
