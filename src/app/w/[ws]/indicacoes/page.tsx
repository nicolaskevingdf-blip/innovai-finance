import { headers } from "next/headers";
import { getWorkspace } from "@/lib/data/workspace";
import { createClient } from "@/lib/supabase/server";
import { Badge, Card, CardHeader, Empty, Money, Notice, PageHeader } from "@/components/ui";
import { CopyButton } from "@/components/client";
import { referralLink } from "@/lib/referral";

export const metadata = { title: "Indicar amigos" };
export const dynamic = "force-dynamic";

type R = { code: string; commission_pct: number | null; signups: number; paying: number; paid_total: number | null; people: { name: string; since: string; paying: boolean }[] };

async function site() {
  const env = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "");
  if (env) return env;
  const h = await headers();
  return h.get("origin") ?? `https://${h.get("host")}`;
}

const cents = (v: number) => Math.round(Number(v) * 100);

export default async function IndicacoesPage({ params }: { params: Promise<{ ws: string }> }) {
  const { ws } = await params;
  await getWorkspace(ws);
  const sb = await createClient();
  const { data, error } = await sb.rpc("my_referrals");
  if (error || !data) return <><PageHeader title="Indicar amigos" /><Notice tone="warn">Não foi possível carregar suas indicações agora. Tente novamente.</Notice></>;
  const r = data as R;
  const link = referralLink(await site(), r.code);
  const msg = `Estou usando o Innovai Finance para organizar as finanças. Cria a tua conta por este link e testa 14 dias grátis: ${link}`;
  const pct = r.commission_pct == null ? null : Number(r.commission_pct);
  const paid = cents(r.paid_total ?? 0);
  const commission = pct == null ? null : Math.round(paid * pct / 100);
  return (
    <div className="space-y-5">
      <PageHeader title="Indicar amigos" subtitle="Compartilhe o seu link. Quem criar conta por ele fica ligado a você." />

      <Card className="p-5">
        <div className="text-[13px] text-muted">Seu link de indicação</div>
        <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
          <input readOnly value={link} aria-label="Seu link de indicação" className="input num flex-1 text-[14px]" />
          <div className="flex gap-2">
            <CopyButton text={link} label="Copiar link" />
            <a className="btn-primary btn-sm" href={`https://wa.me/?text=${encodeURIComponent(msg)}`} target="_blank" rel="noopener noreferrer">Enviar no WhatsApp</a>
          </div>
        </div>
        <p className="mt-2 text-[12.5px] text-faint">Código: <span className="num text-muted">{r.code}</span>. A indicação vale para quem criar a conta em até 30 dias depois de abrir o link.</p>
      </Card>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Card className="p-4"><div className="text-[12px] text-faint">Cadastros pelo seu link</div><div className="num mt-1 text-[26px] font-semibold">{r.signups}</div></Card>
        <Card className="p-4"><div className="text-[12px] text-faint">Viraram assinantes</div><div className="num mt-1 text-[26px] font-semibold text-lime">{r.paying}</div></Card>
        {commission != null ? (
          <Card className="col-span-2 p-4 sm:col-span-1">
            <div className="text-[12px] text-faint">Sua comissão ({pct!.toLocaleString("pt-BR")}%)</div>
            <div className="mt-1 text-[26px] font-semibold text-lime"><Money c={commission} /></div>
            <div className="mt-1 text-[11.5px] text-faint">sobre <Money c={paid} /> em assinaturas (estornos não contam)</div>
          </Card>
        ) : (
          <Card className="col-span-2 p-4 sm:col-span-1"><div className="text-[12px] text-faint">Comissão</div><div className="mt-1 text-[15px] text-muted">A combinar</div></Card>
        )}
      </div>
      {commission == null && <Notice>Quer ganhar comissão pelas assinaturas de quem você indicar? Fale com a Innovai para combinar o percentual; ele aparece aqui assim que for ativado.</Notice>}

      <Card>
        <CardHeader title="Quem se cadastrou" subtitle="Por privacidade, você vê só o primeiro nome." />
        {r.people.length === 0 ? (
          <Empty title="Ninguém ainda" text="Envie o seu link para amigos, família ou clientes." />
        ) : (
          <ul className="divide-y divide-line">
            {r.people.map((p, i) => (
              <li key={i} className="flex items-center justify-between gap-3 px-5 py-3 text-[14px]">
                <div><div className="font-medium">{p.name}</div><div className="text-[12px] text-faint">desde {new Date(p.since + "T12:00:00").toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}</div></div>
                {p.paying ? <Badge tone="lime">Assinante</Badge> : <Badge>Cadastrado</Badge>}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
