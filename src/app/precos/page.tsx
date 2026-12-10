import Link from "next/link";
import clsx from "clsx";
import { Check } from "lucide-react";
import { Logo } from "@/components/logo";
import { SiteFooter } from "@/components/legal";
import { createClient } from "@/lib/supabase/server";
import { getUser } from "@/lib/data/workspace";
import { PLAN_HIGHLIGHTS, brl, priceFor, type PlanPrice } from "@/lib/plans";

export const metadata = { title: "Preços", description: "Planos do Innovai Finance para você e para a sua empresa. 14 dias grátis, Pix ou cartão, sem reajuste surpresa." };
export const revalidate = 300;

export default async function PrecosPage() {
  const sb = await createClient();
  const [{ data }, { data: seats }, user] = await Promise.all([
    sb.from("plans").select("code, name, audience, tagline, features, limits, price_month, price_year, founder_month, founder_year").eq("sellable", true).order("sort"),
    sb.rpc("founder_seats_left"),
    getUser(),
  ]);
  const plans = (data ?? []) as PlanPrice[];
  const founder = Number(seats) > 0;
  const cta = user ? "/inicio" : "/cadastro";
  const groups = [
    { title: "Para você", text: "Organize as finanças da casa, cartões e contas do mês.", items: plans.filter((p) => p.audience === "personal") },
    { title: "Para a sua empresa", text: "Caixa, contas a pagar e a receber, separado das contas pessoais.", items: plans.filter((p) => p.audience === "business") },
  ];
  return (
    <main id="conteudo" className="mx-auto max-w-6xl px-5 pb-16 sm:px-8">
      <header className="flex h-20 items-center justify-between">
        <Link href="/"><Logo size="sm" /></Link>
        <nav className="flex items-center gap-2">
          {user ? <Link href="/inicio" className="btn-primary btn-sm">Abrir o app</Link> : <><Link href="/entrar" className="btn-ghost btn-sm">Entrar</Link><Link href="/cadastro" className="btn-primary btn-sm">Criar conta</Link></>}
        </nav>
      </header>
      <section className="py-8 sm:py-12">
        <div className="eyebrow mb-3 !text-lime">Preços</div>
        <h1 className="max-w-3xl text-[32px] font-extrabold leading-[1.1] sm:text-[48px]">Simples, com IA e <span className="text-lime">sem reajuste surpresa</span>.</h1>
        <p className="mt-4 max-w-2xl text-[16px] text-muted">Teste tudo por 14 dias, sem cartão. Depois, pague por mês ou por ano, com Pix ou cartão. Sem renovação automática: você renova quando quiser.</p>
        {founder && <div className="mt-5 inline-flex rounded-xl border border-lime/40 bg-lime-soft px-4 py-2.5 text-[14px] text-lime"><b>Plano Fundador:</b>&nbsp;preço especial travado enquanto você mantiver o plano. Restam {Number(seats)} vagas.</div>}
      </section>
      {groups.map((g) => (
        <section key={g.title} className="mb-12">
          <h2 className="text-[22px] font-semibold">{g.title}</h2>
          <p className="mb-5 text-[14px] text-muted">{g.text}</p>
          <div className={clsx("grid gap-4", g.items.length > 2 ? "lg:grid-cols-3" : "md:grid-cols-2")}>
            {g.items.map((p) => {
              const isFree = Number(p.price_month) === 0;
              const m = priceFor(p, "month", founder), y = priceFor(p, "year", founder);
              const highlight = p.code === "personal_premium" || p.code === "business_pro";
              return (
                <div key={p.code} className={clsx("card flex flex-col p-6", highlight && "border-lime/50")}>
                  <div className="flex items-center justify-between gap-2"><h3 className="text-[18px] font-semibold">{p.name}</h3>{highlight && <span className="rounded-md bg-lime-soft px-2 py-0.5 text-[12px] font-medium text-lime">Recomendado</span>}</div>
                  <p className="text-[13.5px] text-muted">{p.tagline}</p>
                  {isFree ? <div className="num mt-4 text-[32px] font-semibold">R$ 0</div> : (
                    <>
                      <div className="mt-4 flex items-baseline gap-2"><span className="num text-[32px] font-semibold">{brl(m)}</span><span className="text-[14px] text-muted">/mês</span>
                        {m < Number(p.price_month) && <span className="num text-[14px] text-faint line-through">{brl(Number(p.price_month))}</span>}</div>
                      <div className="text-[13.5px] text-muted">ou {brl(y)}/ano, em até 12x no cartão</div>
                    </>
                  )}
                  <ul className="mt-4 flex-1 space-y-2 text-[14px]">{(PLAN_HIGHLIGHTS[p.code] ?? []).map((h) => <li key={h} className="flex gap-2"><Check size={16} className="mt-0.5 shrink-0 text-lime" />{h}</li>)}</ul>
                  <Link href={cta} className={clsx("mt-6", highlight ? "btn-primary" : "btn-secondary")}>{isFree ? "Começar grátis" : "Testar 14 dias grátis"}</Link>
                </div>
              );
            })}
          </div>
        </section>
      ))}
      <section className="grid gap-4 text-[14px] text-muted sm:grid-cols-3">
        <div className="card p-5"><b className="text-fg">Pix ou cartão</b><p className="mt-1">Pagamento processado pelo Mercado Pago. No plano anual, até 12x no cartão.</p></div>
        <div className="card p-5"><b className="text-fg">Seus dados ficam com você</b><p className="mt-1">Se o plano vencer, nada é apagado: o app volta ao plano grátis até você renovar.</p></div>
        <div className="card p-5"><b className="text-fg">7 dias para desistir</b><p className="mt-1">Não gostou? Peça o reembolso em até 7 dias após o pagamento.</p></div>
      </section>
      <p className="mt-8 text-[12.5px] text-faint">Valores em reais. Consulte os <Link href="/termos" className="underline">Termos de uso</Link> e a <Link href="/reembolso" className="underline">política de reembolso</Link>.</p>
      <div className="mt-10"><SiteFooter /></div>
    </main>
  );
}
