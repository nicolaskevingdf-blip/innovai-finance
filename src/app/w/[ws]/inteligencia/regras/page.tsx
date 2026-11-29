import { Pencil, Plus, Wand2 } from "lucide-react";
import { getWorkspace } from "@/lib/data/workspace";
import { createClient } from "@/lib/supabase/server";
import { Card, CardHeader, Empty, Notice, PageHeader } from "@/components/ui";
import { ActionForm, ConfirmSubmit, Sheet, Submit } from "@/components/client";
import { CategorySelect } from "@/components/tx-form";
import { createRule, deleteRule, toggleRule, updateRule } from "@/app/actions/rules";
import { loadRules } from "@/lib/intelligence/data";
import { loadLearning } from "@/lib/intelligence/server";
import { merchantKey, ruleMatches, type CategoryRule } from "@/lib/intelligence/categorize";
import { formatCnpj } from "@/lib/fiscal";
import { fmtDate } from "@/lib/finance/dates";
import { loadRefs } from "../../refs";
import { IntelNav } from "../nav";

export const metadata = { title: "Minhas regras inteligentes" };
const FIELD: Record<string, string> = { merchant: "Estabelecimento igual a", cnpj: "CNPJ", contains: "Descrição contém" };

export default async function RulesPage({ params }: { params: Promise<{ ws: string }> }) {
  const { ws } = await params;
  const ctx = await getWorkspace(ws);
  const sb = await createClient();
  const [refs, rules, L] = await Promise.all([loadRefs(ctx), loadRules(ws), loadLearning(sb, ws)]);
  const cat = new Map(refs.categories.map((c) => [c.id, c.name]));

  // Padrões do histórico (≥ 3 lançamentos, sempre na mesma categoria) ainda sem regra: o usuário decide se vira regra
  const groups = new Map<string, { label: string; type: "income" | "expense"; cats: Map<string, number>; n: number }>();
  for (const t of L.history) {
    const k = merchantKey(t.description);
    if (!k || k.length < 3 || !t.category_id || (t.type !== "income" && t.type !== "expense")) continue;
    const g = groups.get(`${t.type}:${k}`) ?? { label: t.description.replace(/\s*\(\d+\/\d+\)$/, ""), type: t.type, cats: new Map(), n: 0 };
    g.cats.set(t.category_id, (g.cats.get(t.category_id) ?? 0) + 1); g.n++;
    groups.set(`${t.type}:${k}`, g);
  }
  const patterns = [...groups.entries()].map(([key, g]) => ({ key: key.split(":")[1], ...g, top: [...g.cats.entries()].sort((a, b) => b[1] - a[1])[0] }))
    .filter((g) => g.n >= 3 && g.top[1] === g.n && !(L.rules as CategoryRule[]).some((r) => r.tx_type === g.type && ruleMatches(r, { key: g.key, cnpj: "" })))
    .sort((a, b) => b.n - a.n).slice(0, 6);

  return (
    <>
      <PageHeader eyebrow="Innovai Intelligence" title="Minhas regras inteligentes" subtitle="Preferências que a Innovai usa antes do histórico e da IA para sugerir categorias. Valem apenas neste ambiente."
        actions={ctx.canWrite ? (
          <Sheet title="Nova regra" trigger={<button className="btn-primary"><Plus size={17} /> Nova regra</button>}>
            <ActionForm action={createRule}>
              <input type="hidden" name="ws" value={ws} />
              <label className="block"><span className="label">Quando</span><select name="match_field" className="input" defaultValue="merchant"><option value="merchant">o estabelecimento for</option><option value="contains">a descrição contiver</option><option value="cnpj">o CNPJ for</option></select></label>
              <label className="block"><span className="label">Estabelecimento, palavra ou CNPJ</span><input name="pattern" className="input" placeholder="Ex.: Posto Shell" maxLength={80} /></label>
              <label className="block"><span className="label">Usar a categoria</span>
                <select name="category_id" className="input" defaultValue="">
                  <option value="">Escolha…</option>
                  <optgroup label="Despesas">{refs.categories.filter((c) => c.kind === "expense").map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</optgroup>
                  <optgroup label="Receitas">{refs.categories.filter((c) => c.kind === "income").map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</optgroup>
                </select>
              </label>
              <Submit className="h-12 w-full">Criar regra</Submit>
            </ActionForm>
          </Sheet>
        ) : undefined} />
      <IntelNav base={ctx.base} active="regras" />
      {!ctx.canWrite && <div className="mb-4"><Notice>Seu perfil pode ver as regras, mas apenas perfis financeiros podem criar ou alterar.</Notice></div>}

      <Card className="mb-4">
        <CardHeader title="Regras ativas e pausadas" subtitle="A regra mais específica vence: CNPJ → estabelecimento → palavra contida." />
        {rules.length ? (
          <ul className="mt-2 divide-y divide-line">
            {rules.map((r) => (
              <li key={r.id} className="flex flex-col gap-2 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5" data-testid="rule-row">
                <div className="min-w-0">
                  <div className="text-[14px]"><span className="text-muted">{FIELD[r.match_field]}</span> <b className="font-medium">“{r.match_field === "cnpj" ? formatCnpj(r.pattern) : r.label ?? r.pattern}”</b> → <b className="font-medium text-lime">{cat.get(r.category_id) ?? "(categoria removida)"}</b></div>
                  <div className="mt-0.5 text-[12px] text-faint">{r.tx_type === "income" ? "Receita" : "Despesa"} · {r.origin === "correction" ? "criada a partir de uma correção sua" : "criada manualmente"} · usada {r.hits}× {r.last_used_at ? `· última vez em ${fmtDate(r.last_used_at.slice(0, 10))}` : ""}{!r.active && " · pausada"}</div>
                </div>
                {ctx.canWrite && (
                  <div className="flex shrink-0 items-center gap-1.5">
                    <form action={toggleRule}><input type="hidden" name="ws" value={ws} /><input type="hidden" name="id" value={r.id} /><input type="hidden" name="active" value={String(!r.active)} /><button className="btn-secondary btn-sm">{r.active ? "Pausar" : "Ativar"}</button></form>
                    <Sheet title="Editar regra" trigger={<button className="btn-ghost btn-sm" aria-label="Editar regra"><Pencil size={14} /> Editar</button>}>
                      <ActionForm action={updateRule}>
                        <input type="hidden" name="ws" value={ws} /><input type="hidden" name="id" value={r.id} />
                        <label className="block"><span className="label">Quando</span><select name="match_field" className="input" defaultValue={r.match_field}><option value="merchant">o estabelecimento for</option><option value="contains">a descrição contiver</option><option value="cnpj">o CNPJ for</option></select></label>
                        <label className="block"><span className="label">Estabelecimento, palavra ou CNPJ</span><input name="pattern" className="input" defaultValue={r.match_field === "cnpj" ? r.pattern : r.label ?? r.pattern} maxLength={80} /></label>
                        <label className="block"><span className="label">Categoria</span><CategorySelect categories={refs.categories} kind={r.tx_type as "income" | "expense"} value={r.category_id} name="category_id" /></label>
                        <Submit className="h-12 w-full">Salvar regra</Submit>
                      </ActionForm>
                    </Sheet>
                    <form action={deleteRule}><input type="hidden" name="ws" value={ws} /><input type="hidden" name="id" value={r.id} /><ConfirmSubmit message="Excluir esta regra? As sugestões voltam a usar o histórico e a IA." className="btn-ghost btn-sm text-neg">Excluir</ConfirmSubmit></form>
                  </div>
                )}
              </li>
            ))}
          </ul>
        ) : <Empty icon={<Wand2 size={20} />} title="Nenhuma regra ainda" text="Quando você corrigir a categoria sugerida, a Innovai pergunta se deve manter a preferência. Você também pode criar uma regra manualmente." />}
      </Card>

      {ctx.canWrite && patterns.length > 0 && (
        <Card>
          <CardHeader title="Padrões encontrados no seu histórico" subtitle="Você sempre lançou estes estabelecimentos na mesma categoria. Quer transformar em regra?" />
          <ul className="mt-2 divide-y divide-line">
            {patterns.map((g) => (
              <li key={`${g.type}:${g.key}`} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                <div className="min-w-0 text-[14px]"><b className="font-medium">{g.label}</b> → {cat.get(g.top[0])} <span className="text-[12px] text-faint">({g.n} lançamentos)</span></div>
                <ActionForm action={createRule} className="shrink-0 space-y-0">
                  <input type="hidden" name="ws" value={ws} /><input type="hidden" name="match_field" value="merchant" /><input type="hidden" name="pattern" value={g.label} />
                  <input type="hidden" name="tx_type" value={g.type} /><input type="hidden" name="category_id" value={g.top[0]} /><input type="hidden" name="origin" value="manual" />
                  <Submit inline className="btn-sm">Criar regra</Submit>
                </ActionForm>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <p className="mt-4 text-[12.5px] text-faint">Privacidade: regras e padrões são calculados apenas com os lançamentos deste ambiente. Nada é compartilhado com outros usuários, empresas ou ambientes.</p>
    </>
  );
}
