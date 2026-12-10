import clsx from "clsx";
import { Check } from "lucide-react";
import { redirect } from "next/navigation";
import { getWorkspace } from "@/lib/data/workspace";
import { createClient } from "@/lib/supabase/server";
import { Badge, Card, CardHeader, Notice, PageHeader } from "@/components/ui";
import { startCheckout } from "@/app/actions/billing";
import { billingEnabled } from "@/lib/billing/mercadopago";
import { processPayment } from "@/lib/billing/apply";
import { PLAN_HIGHLIGHTS, PLAN_STATUS_TEXT, brl, priceFor, type PlanPrice } from "@/lib/plans";
import { fmtDateTime } from "@/lib/finance/dates";

export const metadata = { title: "Meu plano" };
export const dynamic = "force-dynamic";

const ERRORS: Record<string, string> = {
  permissao: "Somente o proprietário ou um administrador pode assinar ou renovar.",
  indisponivel: "Os pagamentos ainda não estão disponíveis. Tente novamente mais tarde.",
  plano: "Plano inválido para este ambiente.",
  checkout: "Não foi possível abrir o pagamento agora. Tente novamente em alguns minutos.",
};
const PAY_STATUS: Record<string, { label: string; tone: "lime" | "warn" | "neutral" | "neg" }> = {
  approved: { label: "Aprovado", tone: "lime" }, pending: { label: "Aguardando", tone: "warn" }, in_process: { label: "Em análise", tone: "warn" },
  authorized: { label: "Autorizado", tone: "warn" }, rejected: { label: "Recusado", tone: "neg" }, cancelled: { label: "Cancelado", tone: "neutral" },
  refunded: { label: "Estornado", tone: "neutral" }, charged_back: { label: "Contestado", tone: "neg" },
};

export default async function PlanoPage({ params, searchParams }: { params: Promise<{ ws: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { ws } = await params;
  const q = await searchParams;
  // Retorno do checkout: confirma direto na API do Mercado Pago (sem depender só da notificação)
  // e recarrega a página limpa, para o plano já aparecer atualizado.
  if (q.retorno) {
    const st = q.status ?? q.collection_status;
    const r = q.payment_id ? await processPayment(q.payment_id) : null;
    const pago = r && (r.result === "applied" || r.result === "already_applied") ? "ok"
      : st === "pending" || st === "in_process" ? "pendente" : st === "rejected" || st === "failure" || st === "null" ? "recusado" : "retorno";
    redirect(`/w/${ws}/plano?pago=${pago}`);
  }
  const ctx = await getWorkspace(ws);
  const sb = await createClient();
  const audience = ctx.ws.kind === "business" ? "business" : "personal";
  const [{ data: plans }, { data: seats }, { data: pays }] = await Promise.all([
    sb.from("plans").select("code, name, audience, tagline, features, limits, price_month, price_year, founder_month, founder_year").eq("audience", audience).eq("sellable", true).order("sort"),
    sb.rpc("founder_seats_left"),
    ctx.canAdmin ? sb.from("billing_payments").select("id, plan_code, cycle, amount, status, method, created_at, applied_until").eq("workspace_id", ws).order("created_at", { ascending: false }).limit(20) : Promise.resolve({ data: [] }),
  ]);
  const all = (plans ?? []) as PlanPrice[];
  const paid = all.filter((p) => Number(p.price_month) > 0);
  const free = all.find((p) => Number(p.price_month) === 0);
  const founder = !!ctx.sub?.founder || Number(seats) > 0;
  const sub = ctx.sub;
  const current = all.find((p) => p.code === sub?.plan_code);
  const enabled = billingEnabled();
  return (
    <div className="space-y-5">
      <PageHeader title="Meu plano" subtitle="Pague por mês ou por ano, com Pix ou cartão. Sem renovação automática e sem reajuste surpresa." />
      {q.erro && <Notice tone="warn">{ERRORS[q.erro] ?? "Algo deu errado."}</Notice>}
      {q.pago === "ok" && <Notice tone="lime">Pagamento aprovado! Seu plano já está liberado.</Notice>}
      {q.pago === "pendente" && <Notice>Pagamento em processamento. Assim que o Mercado Pago confirmar (no Pix costuma ser na hora; no boleto, até 2 dias úteis), o plano é liberado automaticamente.</Notice>}
      {q.pago === "recusado" && <Notice tone="warn">O pagamento não foi aprovado. Você pode tentar de novo com outra forma de pagamento.</Notice>}
      {q.pago === "retorno" && <Notice>Recebemos o retorno do pagamento. Se ele foi aprovado, o plano é liberado em instantes.</Notice>}

      <Card className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="eyebrow mb-1">Plano atual</div>
            <div className="text-[18px] font-semibold">{current?.name ?? (sub?.plan_code === "business_free" ? "Empresa Básico" : "—")}</div>
            <div className="mt-1 text-[13.5px] text-muted">{PLAN_STATUS_TEXT(sub)}{sub?.billing_cycle && sub.status === "active" ? ` · pagamento ${sub.billing_cycle === "year" ? "anual" : "mensal"}` : ""}</div>
          </div>
          {sub?.founder && <Badge tone="lime">Plano Fundador: preço travado</Badge>}
        </div>
      </Card>

      {sub?.status === "beta" ? (
        <Notice>Você participa do beta: tem acesso completo sem cobrança. Se quiser apoiar o projeto, pode assinar abaixo; o período pago começa a contar a partir do pagamento.</Notice>
      ) : null}
      {!enabled && <Notice tone="warn">Os pagamentos ainda não estão disponíveis neste ambiente.</Notice>}
      {!ctx.canAdmin && <Notice>Somente o proprietário ou um administrador pode assinar ou renovar o plano.</Notice>}
      {founder && <Notice tone="lime">Plano Fundador: {sub?.founder ? "você já garantiu o preço de fundador enquanto mantiver o plano." : `restam ${Number(seats)} vagas com preço especial, travado enquanto você mantiver o plano.`}</Notice>}

      <div className={clsx("grid gap-4", paid.length + (free ? 1 : 0) > 2 ? "lg:grid-cols-3" : "md:grid-cols-2")}>
        {free && (
          <Card className="flex flex-col p-5">
            <div className="text-[16px] font-semibold">{free.name}</div>
            <div className="text-[13px] text-muted">{free.tagline}</div>
            <div className="num mt-3 text-[26px] font-semibold">R$ 0</div>
            <ul className="mt-3 flex-1 space-y-1.5 text-[13.5px]">{(PLAN_HIGHLIGHTS[free.code] ?? []).map((h) => <li key={h} className="flex gap-2"><Check size={15} className="mt-0.5 shrink-0 text-lime" />{h}</li>)}</ul>
            <div className="mt-4 text-[12.5px] text-faint">Sem o plano pago, o ambiente volta para este plano. Nenhum dado é apagado.</div>
          </Card>
        )}
        {paid.map((p) => {
          const m = priceFor(p, "month", founder), y = priceFor(p, "year", founder);
          const isCurrent = sub?.paid_plan_code === p.code && sub?.status === "active" && !sub.expired;
          return (
            <Card key={p.code} className={clsx("flex flex-col p-5", isCurrent && "border-lime/50")}>
              <div className="flex items-center justify-between gap-2"><div className="text-[16px] font-semibold">{p.name}</div>{isCurrent && <Badge tone="lime">Seu plano</Badge>}</div>
              <div className="text-[13px] text-muted">{p.tagline}</div>
              <div className="mt-3 flex items-baseline gap-2"><span className="num text-[26px] font-semibold">{brl(m)}</span><span className="text-[13px] text-muted">/mês</span>
                {m < Number(p.price_month) && <span className="num text-[13px] text-faint line-through">{brl(Number(p.price_month))}</span>}</div>
              <div className="text-[13px] text-muted">ou <b className="text-fg">{brl(y)}</b>/ano (até 12x no cartão){y < Number(p.price_year) && <span className="text-faint line-through"> {brl(Number(p.price_year))}</span>}</div>
              <ul className="mt-3 flex-1 space-y-1.5 text-[13.5px]">{(PLAN_HIGHLIGHTS[p.code] ?? []).map((h) => <li key={h} className="flex gap-2"><Check size={15} className="mt-0.5 shrink-0 text-lime" />{h}</li>)}</ul>
              {ctx.canAdmin && enabled && (
                <div className="mt-4 grid gap-2 sm:grid-cols-2">
                  {(["month", "year"] as const).map((cycle) => (
                    <form key={cycle} action={startCheckout}>
                      <input type="hidden" name="ws" value={ws} /><input type="hidden" name="plan" value={p.code} /><input type="hidden" name="cycle" value={cycle} />
                      <button className={clsx("w-full", cycle === "year" ? "btn-primary" : "btn-secondary")}>{isCurrent ? "Renovar" : "Pagar"} {cycle === "year" ? "1 ano" : "1 mês"}</button>
                    </form>
                  ))}
                </div>
              )}
            </Card>
          );
        })}
      </div>

      {ctx.canAdmin && (pays ?? []).length > 0 && (
        <Card>
          <CardHeader title="Pagamentos" subtitle="Processados pelo Mercado Pago" />
          <ul className="divide-y divide-line px-5 pb-3">
            {pays!.map((p) => {
              const st = PAY_STATUS[p.status] ?? { label: p.status, tone: "neutral" as const };
              return (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-[13.5px]">
                  <span className="min-w-0">{all.find((x) => x.code === p.plan_code)?.name ?? p.plan_code} · {p.cycle === "year" ? "1 ano" : "1 mês"} · <span className="num">{brl(Number(p.amount))}</span>
                    <span className="block text-[12px] text-faint">{fmtDateTime(p.created_at)}{p.status === "approved" && p.applied_until ? ` · válido até ${new Date(p.applied_until).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}` : ""}</span></span>
                  <Badge tone={st.tone}>{st.label}</Badge>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
      <p className="text-[12.5px] text-faint">Pagamentos processados pelo Mercado Pago. Você pode desistir em até 7 dias após o pagamento e receber o valor de volta (Código de Defesa do Consumidor, art. 49): veja a <a href="/reembolso" className="underline">política de reembolso</a>.</p>
    </div>
  );
}
