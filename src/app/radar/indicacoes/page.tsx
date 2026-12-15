import { Card, CardHeader, Empty, Money, Notice, PageHeader } from "@/components/ui";
import { createClient } from "@/lib/supabase/server";
import { requireRadarAdmin } from "@/lib/radar/data";
import { setReferralCommission } from "@/app/actions/radar";
import { Kpi } from "../ui";

export const metadata = { title: "Indicações" };
export const dynamic = "force-dynamic";

type Row = { id: string; name: string; code: string; commission_pct: number | null; signups: number; paying: number; paid_total: number };
const cents = (v: number) => Math.round(Number(v) * 100);

/** Parceiros que trouxeram cadastros, com o total pago pelos indicados e a comissão devida (somente admin). */
export default async function IndicacoesAdminPage() {
  await requireRadarAdmin();
  const sb = await createClient();
  const { data, error } = await sb.rpc("admin_referrals");
  if (error) return <><PageHeader eyebrow="Innovai Radar" title="Indicações" /><Notice tone="warn">Não foi possível carregar as indicações.</Notice></>;
  const rows = (data ?? []) as Row[];
  const due = rows.reduce((s, r) => s + (r.commission_pct == null ? 0 : Math.round(cents(r.paid_total) * Number(r.commission_pct) / 100)), 0);
  return (
    <div className="space-y-5">
      <PageHeader eyebrow="Innovai Radar" title="Indicações" subtitle="Quem trouxe cadastros pelo link de indicação. Defina o percentual de cada parceiro; a comissão considera só pagamentos aprovados (estornos saem da conta)." />
      <div className="grid gap-3 sm:grid-cols-3">
        <Kpi label="Parceiros com indicações" value={rows.length} />
        <Kpi label="Cadastros indicados" value={rows.reduce((s, r) => s + Number(r.signups), 0)} />
        <Kpi label="Comissão acumulada" value={<Money c={due} />} tone="lime" hint="Total desde o início; descontar o que já foi pago" />
      </div>
      <Card>
        <CardHeader title="Parceiros" />
        {rows.length === 0 ? <Empty title="Nenhuma indicação ainda" text="Quando alguém criar conta pelo link de outra pessoa, ela aparece aqui." /> : (
          <ul className="divide-y divide-line">
            {rows.map((r) => {
              const com = r.commission_pct == null ? null : Math.round(cents(r.paid_total) * Number(r.commission_pct) / 100);
              return (
                <li key={r.id} className="flex flex-col gap-3 px-5 py-4 text-[14px] sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="font-medium">{r.name} <span className="num text-[12px] text-faint">{r.code}</span></div>
                    <div className="text-[12.5px] text-muted">{r.signups} cadastro(s) · {r.paying} assinante(s) · pago <Money c={cents(r.paid_total)} />{com != null && <> · comissão <Money c={com} className="text-lime" /></>}</div>
                  </div>
                  <form action={setReferralCommission} className="flex items-center gap-2">
                    <input type="hidden" name="user" value={r.id} />
                    <label className="flex items-center gap-1.5 text-[13px] text-muted">Comissão
                      <input name="pct" inputMode="decimal" defaultValue={r.commission_pct ?? ""} placeholder="—" aria-label={`Comissão de ${r.name} em %`} className="input w-20 text-right" />%
                    </label>
                    <button className="btn-secondary btn-sm">Salvar</button>
                  </form>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
