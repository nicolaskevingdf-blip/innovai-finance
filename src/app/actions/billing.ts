"use server";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { z } from "zod";
import { getWorkspace } from "@/lib/data/workspace";
import { createClient } from "@/lib/supabase/server";
import { billingEnabled, createCheckout } from "@/lib/billing/mercadopago";
import { priceFor, type PlanPrice } from "@/lib/plans";
import { errorKind, logEvent } from "@/lib/log";

async function siteUrl() {
  const env = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "");
  if (env) return env;
  const h = await headers();
  return h.get("origin") ?? `https://${h.get("host")}`;
}

/** Cria o checkout do Mercado Pago para 1 mês ou 1 ano do plano e redireciona o usuário para pagar. */
export async function startCheckout(fd: FormData) {
  const p = z.object({ ws: z.string().uuid(), plan: z.string().max(40), cycle: z.enum(["month", "year"]) }).safeParse({ ws: fd.get("ws"), plan: fd.get("plan"), cycle: fd.get("cycle") });
  if (!p.success) redirect("/");
  const { ws, plan, cycle } = p.data;
  const ctx = await getWorkspace(ws);
  const back = `${ctx.base}/plano`;
  if (!ctx.canAdmin) redirect(`${back}?erro=permissao`);
  if (!billingEnabled()) redirect(`${back}?erro=indisponivel`);
  const sb = await createClient();
  const [{ data: row }, { data: seats }] = await Promise.all([
    sb.from("plans").select("code, name, audience, tagline, features, limits, price_month, price_year, founder_month, founder_year").eq("code", plan).eq("sellable", true).maybeSingle(),
    sb.rpc("founder_seats_left"),
  ]);
  const pl = row as PlanPrice | null;
  const audience = ctx.ws.kind === "business" ? "business" : "personal";
  if (!pl || pl.audience !== audience || !(Number(pl.price_month) > 0)) redirect(`${back}?erro=plano`);
  const amount = priceFor(pl, cycle, !!ctx.sub?.founder || Number(seats) > 0);
  const site = await siteUrl();
  let url: string;
  try {
    url = await createCheckout({ ws, plan, planName: pl.name, cycle, amount, payerEmail: ctx.email || undefined, returnUrl: `${site}${back}?retorno=1`, notifyUrl: `${site}/api/pagamentos/mercadopago` });
  } catch (e) {
    logEvent("error", "billing_checkout_failed", { ...errorKind(e), detail: e instanceof Error ? e.message : undefined });
    redirect(`${back}?erro=checkout`);
  }
  redirect(url);
}
