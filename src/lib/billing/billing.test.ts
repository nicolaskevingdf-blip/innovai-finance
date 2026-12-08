import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { buildRef, parseRef, verifySignature } from "./mercadopago";
import { daysLeft, planNotice, priceFor, type PlanPrice, type Subscription } from "../plans";

const WS = "8fc0ac56-a9ef-496c-befa-1f516c904f37";
const premium: PlanPrice = { code: "personal_premium", name: "Pessoal Premium", audience: "personal", tagline: null, features: [], limits: {}, price_month: 14.9, price_year: 129, founder_month: 9.9, founder_year: 99 };

describe("referência do pagamento", () => {
  it("ida e volta", () => expect(parseRef(buildRef(WS, "business_pro", "year"))).toEqual({ ws: WS, plan: "business_pro", cycle: "year" }));
  it("rejeita referências estranhas", () => {
    for (const r of [null, "", "teste", `inv1:${WS}:x:month`, `inv1:${WS}:personal_premium:week`, `inv1:../:personal_premium:month`]) expect(parseRef(r)).toBeNull();
  });
});

describe("assinatura da notificação", () => {
  const secret = "segredo";
  const sign = (id: string, req: string, ts: string) => createHmac("sha256", secret).update(`id:${id};request-id:${req};ts:${ts};`).digest("hex");
  it("aceita assinatura válida", () => expect(verifySignature({ signature: `ts=1700,v1=${sign("123", "abc", "1700")}`, requestId: "abc", dataId: "123", secret })).toBe(true));
  it("recusa assinatura de outro pagamento ou ausente", () => {
    expect(verifySignature({ signature: `ts=1700,v1=${sign("999", "abc", "1700")}`, requestId: "abc", dataId: "123", secret })).toBe(false);
    expect(verifySignature({ signature: null, requestId: "abc", dataId: "123", secret })).toBe(false);
    expect(verifySignature({ signature: "ts=1700", requestId: "abc", dataId: "123", secret })).toBe(false);
  });
});

describe("preço", () => {
  it("fundador e normal", () => {
    expect(priceFor(premium, "month", true)).toBe(9.9);
    expect(priceFor(premium, "year", true)).toBe(99);
    expect(priceFor(premium, "month", false)).toBe(14.9);
    expect(priceFor({ ...premium, founder_month: null }, "month", true)).toBe(14.9);
  });
});

describe("avisos de plano", () => {
  const now = Date.parse("2026-12-09T12:00:00Z");
  const base: Subscription = { plan_code: "personal_premium", status: "trialing", features: [] };
  const inDays = (d: number) => new Date(now + d * 864e5).toISOString();
  it("beta e teste longe do fim não avisam", () => {
    expect(planNotice({ ...base, status: "beta" }, now)).toBeNull();
    expect(planNotice({ ...base, trial_ends_at: inDays(10) }, now)).toBeNull();
  });
  it("teste acabando e acabado", () => {
    expect(planNotice({ ...base, trial_ends_at: inDays(2) }, now)?.text).toContain("2 dias");
    expect(planNotice({ ...base, expired: true }, now)?.tone).toBe("warn");
  });
  it("plano pago vencendo", () => {
    expect(planNotice({ ...base, status: "active", current_period_end: inDays(20) }, now)).toBeNull();
    expect(planNotice({ ...base, status: "active", current_period_end: inDays(1) }, now)?.text).toContain("1 dia");
  });
  it("dias restantes", () => { expect(daysLeft(inDays(1.2), now)).toBe(2); expect(daysLeft(inDays(-3), now)).toBe(0); });
});
