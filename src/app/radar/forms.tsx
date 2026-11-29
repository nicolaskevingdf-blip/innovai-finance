"use client";
import { addFinding, addRating, addSource, createCompetitor, importResearch, saveCompetitor, saveOpportunity, setInnovaiStatus, setSupport } from "@/app/actions/radar";
import { useRouter } from "next/navigation";
import { ActionForm, Submit } from "@/components/client";
import { CRITERIA, EVIDENCE_LABEL, OPP_STATUS, SOURCE_KIND_LABEL, STATUS_LABEL } from "@/lib/radar/model";
import type { Competitor, Feature, Opportunity, Support } from "@/lib/radar/data";
export function NewCompetitorForm() {
  const router = useRouter();
  return (
    <ActionForm action={createCompetitor} onDone={(s) => { if (s?.ok && s.data) router.push(`/radar/concorrentes/${(s.data as { slug: string }).slug}`); }}>
      <label className="block"><span className="label">Nome</span><input name="name" required className="input" /></label>
      <label className="block"><span className="label">Segmento</span><select name="segment" className="input" defaultValue="personal"><option value="personal">Pessoal</option><option value="business">Empresarial</option><option value="both">Pessoal e empresarial</option><option value="niche">Nicho</option></select></label>
      <label className="block"><span className="label">Site oficial</span><input name="website" type="url" placeholder="https://" className="input" /></label>
      <Submit className="w-full">Adicionar e abrir ficha</Submit>
    </ActionForm>
  );
}


const today = () => new Date().toISOString().slice(0, 10);
const Evidence = ({ value }: { value?: string }) => (
  <label className="block"><span className="label">Tipo de evidência</span><select name="evidence" defaultValue={value ?? "confirmed"} className="input">{Object.entries(EVIDENCE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
);
const plat = (v: unknown) => (v === true ? "yes" : v === false ? "no" : v === "partial" ? "partial" : "");

export function EditCompetitorForm({ c }: { c: Competitor }) {
  const Plat = ({ k, label }: { k: "ios" | "android" | "web"; label: string }) => (
    <label className="block"><span className="label">{label}</span><select name={`pl_${k}`} defaultValue={plat(c.platforms?.[k])} className="input"><option value="">Não confirmado</option><option value="yes">Sim</option><option value="partial">Parcial</option><option value="no">Não</option></select></label>
  );
  return (
    <ActionForm action={saveCompetitor}>
      <input type="hidden" name="id" value={c.id} />
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block"><span className="label">Nome</span><input name="name" defaultValue={c.name} required className="input" /></label>
        <label className="block"><span className="label">Segmento</span><select name="segment" defaultValue={c.segment} className="input"><option value="personal">Pessoal</option><option value="business">Empresarial</option><option value="both">Pessoal e empresarial</option><option value="niche">Nicho</option></select></label>
        <label className="block"><span className="label">Site oficial</span><input name="website" type="url" defaultValue={c.website ?? ""} className="input" /></label>
        <label className="block"><span className="label">País</span><input name="country" defaultValue={c.country ?? ""} className="input" /></label>
      </div>
      <label className="block"><span className="label">Público-alvo</span><input name="audience" defaultValue={c.audience ?? ""} className="input" /></label>
      <label className="block"><span className="label">Resumo</span><textarea name="summary" rows={3} defaultValue={c.summary ?? ""} className="input" /></label>
      <label className="block"><span className="label">Preços e planos (com data e fonte)</span><textarea name="pricing" rows={3} defaultValue={c.pricing ?? ""} className="input" /></label>
      <div className="grid grid-cols-3 gap-3"><Plat k="android" label="Android" /><Plat k="ios" label="iOS" /><Plat k="web" label="Web" /></div>
      {(["strengths", "weaknesses", "differentiators", "opportunities"] as const).map((k) => (
        <label key={k} className="block"><span className="label">{{ strengths: "Pontos fortes", weaknesses: "Pontos fracos", differentiators: "Diferenciais", opportunities: "Oportunidades para a Innovai" }[k]} <span className="text-faint">(um por linha)</span></span><textarea name={k} rows={3} defaultValue={c[k].join("\n")} className="input" /></label>
      ))}
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block"><span className="label">Tags <span className="text-faint">(separe por vírgula)</span></span><input name="tags" defaultValue={c.tags.join(", ")} className="input" /></label>
        <label className="block"><span className="label">Data da pesquisa</span><input type="date" name="researched_at" defaultValue={c.researched_at ?? today()} className="input" /></label>
      </div>
      <label className="block"><span className="label">Observações</span><textarea name="notes" rows={4} defaultValue={c.notes ?? ""} className="input" /></label>
      <Submit className="w-full">Salvar ficha</Submit>
    </ActionForm>
  );
}

export function SupportForm({ competitorId, feature, current }: { competitorId: string; feature: Feature; current?: Support }) {
  return (
    <ActionForm action={setSupport}>
      <input type="hidden" name="competitor_id" value={competitorId} /><input type="hidden" name="feature_id" value={feature.id} />
      <p className="text-[13px] text-muted">{feature.description ?? feature.name}</p>
      <label className="block"><span className="label">Situação</span><select name="status" defaultValue={current?.status ?? "unconfirmed"} className="input">{Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      <Evidence value={current?.evidence} />
      <label className="block"><span className="label">Fonte (URL)</span><input name="source_url" type="url" defaultValue={current?.source_url ?? ""} placeholder="https://" className="input" /><span className="mt-1 block text-[12px] text-faint">Obrigatória, exceto para “Não confirmado” ou “Hipótese”.</span></label>
      <label className="block"><span className="label">Observação</span><input name="note" defaultValue={current?.note ?? ""} className="input" /></label>
      <Submit className="w-full">Salvar</Submit>
    </ActionForm>
  );
}

export function InnovaiStatusForm({ feature }: { feature: Feature }) {
  return (
    <ActionForm action={setInnovaiStatus}>
      <input type="hidden" name="id" value={feature.id} />
      <label className="block"><span className="label">A Innovai possui?</span><select name="innovai" defaultValue={feature.innovai} className="input"><option value="yes">Possui</option><option value="partial">Parcial</option><option value="no">Não possui</option></select></label>
      <label className="block"><span className="label">Observação</span><input name="innovai_note" defaultValue={feature.innovai_note ?? ""} className="input" /></label>
      <Submit className="w-full">Salvar</Submit>
    </ActionForm>
  );
}

export function FindingForm({ competitorId, competitors }: { competitorId?: string; competitors?: { id: string; name: string }[] }) {
  return (
    <ActionForm action={addFinding} keepOpen resetOnSuccess>
      {competitorId ? <input type="hidden" name="competitor_id" value={competitorId} /> : (
        <label className="block"><span className="label">Concorrente</span><select name="competitor_id" className="input"><option value="">Mercado em geral</option>{competitors?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      )}
      <label className="block"><span className="label">Tipo</span><select name="kind" className="input"><option value="complaint">Reclamação</option><option value="praise">Elogio</option></select></label>
      <label className="block"><span className="label">O que foi dito</span><textarea name="text" rows={3} required className="input" /></label>
      <Evidence value="user_opinion" />
      <label className="block"><span className="label">Fonte (URL)</span><input name="source_url" type="url" placeholder="https://" className="input" /></label>
      <Submit className="w-full">Adicionar</Submit>
    </ActionForm>
  );
}

export function SourceForm({ competitorId, competitors }: { competitorId?: string; competitors?: { id: string; name: string }[] }) {
  return (
    <ActionForm action={addSource} keepOpen resetOnSuccess>
      {competitorId ? <input type="hidden" name="competitor_id" value={competitorId} /> : (
        <label className="block"><span className="label">Concorrente</span><select name="competitor_id" className="input"><option value="">Mercado em geral</option>{competitors?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      )}
      <label className="block"><span className="label">URL</span><input name="url" type="url" required placeholder="https://" className="input" /></label>
      <label className="block"><span className="label">Título</span><input name="title" className="input" /></label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block"><span className="label">Tipo</span><select name="kind" className="input">{Object.entries(SOURCE_KIND_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label className="block"><span className="label">Data de acesso</span><input type="date" name="accessed_at" defaultValue={today()} className="input" /></label>
      </div>
      <label className="block"><span className="label">O que a fonte mostra</span><input name="note" className="input" /></label>
      <Submit className="w-full">Registrar fonte</Submit>
    </ActionForm>
  );
}

export function RatingForm({ competitorId, competitors, rater }: { competitorId?: string; competitors?: { id: string; name: string }[]; rater?: string }) {
  return (
    <ActionForm action={addRating} keepOpen resetOnSuccess>
      {competitorId ? <input type="hidden" name="competitor_id" value={competitorId} /> : (
        <label className="block"><span className="label">Concorrente</span><select name="competitor_id" required className="input">{competitors?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      )}
      <div className="grid grid-cols-[1fr_6rem] gap-3">
        <label className="block"><span className="label">Critério</span><select name="criterion" className="input">{Object.entries(CRITERIA).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label className="block"><span className="label">Nota (0–10)</span><input name="score" type="number" min={0} max={10} step={0.5} required inputMode="decimal" className="input" /></label>
      </div>
      <label className="block"><span className="label">Justificativa</span><textarea name="justification" rows={2} required minLength={10} className="input" /></label>
      <label className="block"><span className="label">Evidência</span><textarea name="evidence" rows={2} required className="input" placeholder="O que foi observado, testado ou lido" /></label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block"><span className="label">Fonte (URL)</span><input name="source_url" type="url" placeholder="https://" className="input" /></label>
        <label className="block"><span className="label">Avaliador</span><input name="rater" required defaultValue={rater} className="input" /></label>
      </div>
      <Submit className="w-full">Registrar nota</Submit>
    </ActionForm>
  );
}

export function OpportunityForm({ o, competitors }: { o?: Opportunity; competitors: { slug: string; name: string }[] }) {
  return (
    <ActionForm action={saveOpportunity} resetOnSuccess={!o}>
      {o && <input type="hidden" name="id" value={o.id} />}
      <label className="block"><span className="label">Nome</span><input name="title" defaultValue={o?.title} required className="input" /></label>
      <label className="block"><span className="label">Descrição</span><textarea name="description" rows={2} defaultValue={o?.description ?? ""} className="input" /></label>
      <label className="block"><span className="label">Problema do usuário</span><textarea name="problem" rows={2} defaultValue={o?.problem ?? ""} className="input" /></label>
      <div className="grid grid-cols-3 gap-3">
        <label className="block"><span className="label">Impacto (1–5)</span><input name="impact" type="number" min={1} max={5} required defaultValue={o?.impact ?? 3} className="input" /></label>
        <label className="block"><span className="label">Esforço (1–5)</span><input name="effort" type="number" min={1} max={5} required defaultValue={o?.effort ?? 3} className="input" /></label>
        <label className="block"><span className="label">Complexidade</span><input name="complexity" type="number" min={1} max={5} defaultValue={o?.complexity ?? ""} className="input" /></label>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label className="block"><span className="label">Status</span><select name="status" defaultValue={o?.status ?? "ideia"} className="input">{Object.entries(OPP_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label className="block"><span className="label">Prioridade</span><input name="priority" type="number" min={1} max={99} defaultValue={o?.priority ?? ""} className="input" /></label>
      </div>
      <div><span className="label">Concorrentes que já oferecem</span>
        <div className="flex flex-wrap gap-1.5">{competitors.map((c) => <label key={c.slug} className="chip h-8 cursor-pointer px-3 text-[12.5px]"><input type="checkbox" name="competitors" value={c.slug} defaultChecked={o?.competitors.includes(c.slug)} className="sr-only" />{c.name}</label>)}</div>
      </div>
      <label className="block"><span className="label">Evidências</span><textarea name="evidence" rows={2} defaultValue={o?.evidence ?? ""} className="input" /></label>
      <label className="block"><span className="label">Benefício para o usuário</span><textarea name="benefit" rows={2} defaultValue={o?.benefit ?? ""} className="input" /></label>
      <label className="block"><span className="label">Diferencial possível da Innovai</span><textarea name="differentiator" rows={2} defaultValue={o?.differentiator ?? ""} className="input" /></label>
      <label className="block"><span className="label">Custo estimado</span><input name="cost" defaultValue={o?.cost ?? ""} className="input" /></label>
      <Submit className="w-full">{o ? "Salvar alterações" : "Criar oportunidade"}</Submit>
    </ActionForm>
  );
}

export function ImportResearchButton({ label = "Importar pesquisa" }: { label?: string }) {
  return (
    <ActionForm action={importResearch} keepOpen className="!space-y-2">
      <Submit className="btn-secondary btn-sm" pendingText="Importando…">{label}</Submit>
    </ActionForm>
  );
}
