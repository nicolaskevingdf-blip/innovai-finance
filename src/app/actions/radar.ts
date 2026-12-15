"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRadarAdmin } from "@/lib/radar/data";
import { CRITERIA } from "@/lib/radar/model";
import { fail, formObject, type ActionState } from "./_util";

const lines = (s?: string) => (s ?? "").split("\n").map((x) => x.trim()).filter(Boolean).slice(0, 30);
const optText = (max: number) => z.string().max(max).optional().transform((s) => (s && s.trim() ? s.trim() : null));
const optUrl = z.string().trim().max(500).optional().transform((s) => (s ? s : null)).refine((s) => !s || /^https?:\/\//.test(s), "Informe uma URL começando com http(s)://");
const done = (msg: string): ActionState => { revalidatePath("/radar", "layout"); return { ok: true, message: msg }; };

/** Atualiza a ficha do concorrente (texto livre, listas uma por linha). */
export async function saveCompetitor(_: ActionState, fd: FormData): Promise<ActionState> {
  const { sb } = await requireRadarAdmin();
  const f = formObject(fd);
  const p = z.object({
    id: z.string().uuid(), name: z.string().trim().min(2).max(80), website: optUrl, country: optText(60), audience: optText(200),
    summary: optText(1000), pricing: optText(1000), notes: optText(5000), segment: z.enum(["personal", "business", "both", "niche"]),
  }).safeParse(f);
  if (!p.success) return fail(p.error);
  const plat = (k: string) => (f[`pl_${k}`] === "yes" ? true : f[`pl_${k}`] === "no" ? false : f[`pl_${k}`] === "partial" ? "partial" : null);
  const { error } = await sb.from("radar_competitors").update({
    ...p.data, strengths: lines(f.strengths), weaknesses: lines(f.weaknesses), differentiators: lines(f.differentiators),
    opportunities: lines(f.opportunities), tags: lines((f.tags ?? "").replace(/,/g, "\n")).map((t) => t.toLowerCase()),
    platforms: { ios: plat("ios"), android: plat("android"), web: plat("web") }, researched_at: f.researched_at || null, updated_at: new Date().toISOString(),
  }).eq("id", p.data.id);
  return error ? fail(error) : done("Ficha atualizada.");
}

export async function createCompetitor(_: ActionState, fd: FormData): Promise<ActionState> {
  const { sb } = await requireRadarAdmin();
  const p = z.object({ name: z.string().trim().min(2).max(80), segment: z.enum(["personal", "business", "both", "niche"]), website: optUrl }).safeParse(formObject(fd));
  if (!p.success) return fail(p.error);
  const slug = p.data.name.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "concorrente";
  const { error } = await sb.from("radar_competitors").insert({ ...p.data, slug });
  if (error) return /duplicate/i.test(error.message) ? { error: "Já existe um concorrente com esse nome." } : fail(error);
  revalidatePath("/radar", "layout");
  return { ok: true, message: "Concorrente adicionado.", data: { slug } };
}

export async function toggleFavorite(fd: FormData) {
  const { sb } = await requireRadarAdmin();
  const id = z.string().uuid().parse(fd.get("id"));
  const { data } = await sb.from("radar_competitors").select("favorite").eq("id", id).single();
  await sb.from("radar_competitors").update({ favorite: !data?.favorite }).eq("id", id);
  revalidatePath("/radar", "layout");
}

/** Define se um concorrente oferece um recurso, com o tipo de evidência e a fonte. */
export async function setSupport(_: ActionState, fd: FormData): Promise<ActionState> {
  const { sb } = await requireRadarAdmin();
  const p = z.object({
    competitor_id: z.string().uuid(), feature_id: z.string().uuid(),
    status: z.enum(["yes", "partial", "no", "unconfirmed", "premium"]),
    evidence: z.enum(["confirmed", "announced", "observed", "user_opinion", "hypothesis"]),
    note: optText(500), source_url: optUrl,
  }).safeParse(formObject(fd));
  if (!p.success) return fail(p.error);
  if (p.data.status !== "unconfirmed" && p.data.evidence !== "hypothesis" && !p.data.source_url)
    return { error: "Informe a fonte. Sem fonte, marque como “Não confirmado” ou evidência “Hipótese”." };
  const { error } = await sb.from("radar_support").upsert({ ...p.data, checked_at: new Date().toISOString().slice(0, 10) });
  return error ? fail(error) : done("Recurso atualizado.");
}

export async function setInnovaiStatus(_: ActionState, fd: FormData): Promise<ActionState> {
  const { sb } = await requireRadarAdmin();
  const p = z.object({ id: z.string().uuid(), innovai: z.enum(["yes", "partial", "no"]), innovai_note: optText(300) }).safeParse(formObject(fd));
  if (!p.success) return fail(p.error);
  const { error } = await sb.from("radar_features").update({ innovai: p.data.innovai, innovai_note: p.data.innovai_note }).eq("id", p.data.id);
  return error ? fail(error) : done("Status da Innovai atualizado.");
}

export async function addFinding(_: ActionState, fd: FormData): Promise<ActionState> {
  const { sb } = await requireRadarAdmin();
  const p = z.object({
    competitor_id: z.string().uuid().optional().or(z.literal("").transform(() => undefined)), kind: z.enum(["complaint", "praise"]),
    text: z.string().trim().min(5).max(500), evidence: z.enum(["confirmed", "announced", "observed", "user_opinion", "hypothesis"]), source_url: optUrl,
  }).safeParse(formObject(fd));
  if (!p.success) return fail(p.error);
  const { error } = await sb.from("radar_findings").insert({ ...p.data, competitor_id: p.data.competitor_id ?? null });
  return error ? fail(error) : done("Registro adicionado.");
}

export async function addSource(_: ActionState, fd: FormData): Promise<ActionState> {
  const { sb } = await requireRadarAdmin();
  const p = z.object({
    competitor_id: z.string().uuid().optional().or(z.literal("").transform(() => undefined)),
    url: z.string().trim().url("URL inválida").max(500), title: optText(200), note: optText(500),
    kind: z.enum(["official", "store", "review", "community", "press", "academic", "other"]),
    accessed_at: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida"),
  }).safeParse(formObject(fd));
  if (!p.success) return fail(p.error);
  const { error } = await sb.from("radar_sources").insert({ ...p.data, competitor_id: p.data.competitor_id ?? null });
  return error ? fail(error) : done("Fonte registrada.");
}

/** Nota interna 0–10. Exige justificativa e evidência: notas não são atribuídas automaticamente. */
export async function addRating(_: ActionState, fd: FormData): Promise<ActionState> {
  const { sb } = await requireRadarAdmin();
  const p = z.object({
    competitor_id: z.string().uuid(), criterion: z.enum(Object.keys(CRITERIA) as [string, ...string[]]),
    score: z.coerce.number().min(0, "De 0 a 10").max(10, "De 0 a 10"),
    justification: z.string().trim().min(10, "Escreva uma justificativa (mín. 10 caracteres)").max(1000),
    evidence: z.string().trim().min(5, "Descreva a evidência").max(1000), source_url: optUrl,
    rater: z.string().trim().min(2, "Informe o avaliador").max(80),
  }).safeParse(formObject(fd));
  if (!p.success) return fail(p.error);
  const { error } = await sb.from("radar_ratings").insert({ ...p.data, score: Math.round(p.data.score * 10) / 10 });
  return error ? fail(error) : done("Nota registrada.");
}

export async function deleteRating(fd: FormData) {
  const { sb } = await requireRadarAdmin();
  await sb.from("radar_ratings").delete().eq("id", z.string().uuid().parse(fd.get("id")));
  revalidatePath("/radar", "layout");
}

export async function saveOpportunity(_: ActionState, fd: FormData): Promise<ActionState> {
  const { sb } = await requireRadarAdmin();
  const f = formObject(fd);
  const int15 = z.coerce.number().int().min(1).max(5);
  const p = z.object({
    id: z.string().uuid().optional().or(z.literal("").transform(() => undefined)),
    title: z.string().trim().min(3).max(120), description: optText(2000), problem: optText(1000), evidence: optText(2000),
    benefit: optText(1000), differentiator: optText(1000), cost: optText(300),
    impact: int15, effort: int15, complexity: int15.optional().or(z.literal("").transform(() => undefined)),
    priority: z.coerce.number().int().min(1).max(99).optional().or(z.literal("").transform(() => undefined)),
    status: z.enum(["ideia", "avaliando", "planejado", "em_desenvolvimento", "entregue", "descartado"]),
  }).safeParse(f);
  if (!p.success) return fail(p.error);
  const { id, ...rest } = p.data;
  const row = { ...rest, complexity: rest.complexity ?? null, priority: rest.priority ?? null, competitors: fd.getAll("competitors").map(String).slice(0, 30), updated_at: new Date().toISOString() };
  const { error } = id ? await sb.from("radar_opportunities").update(row).eq("id", id) : await sb.from("radar_opportunities").insert(row);
  return error ? fail(error) : done(id ? "Oportunidade atualizada." : "Oportunidade criada.");
}

/**
 * Importa a pesquisa versionada no código (src/lib/radar/research). Idempotente: atualiza o que existe,
 * cria o que falta e nunca duplica fontes, opiniões ou oportunidades. Não apaga notas nem edições manuais
 * de campos que a pesquisa não traz (observações, favoritos, notas internas).
 */
export async function importResearch(): Promise<ActionState> {
  const { sb } = await requireRadarAdmin();
  const { RESEARCH: R, FEATURES } = await import("@/lib/radar/research");
  try {
    const feats = FEATURES.map(([key, grp, name, description, innovai, note], sort) => ({ key, grp, name, description: description || null, innovai, innovai_note: note || null, sort }));
    const fe = await sb.from("radar_features").upsert(feats, { onConflict: "key" }).select("id,key");
    if (fe.error) throw fe.error;
    const fid = new Map(fe.data.map((f) => [f.key, f.id]));
    const COLS = ["slug", "name", "website", "country", "segment", "audience", "summary", "pricing", "plans", "platforms", "strengths", "weaknesses", "differentiators", "opportunities", "tags"] as const;
    const comps = R.competitors.map((c) => ({ ...Object.fromEntries(COLS.map((k) => [k, c[k]])), researched_at: R.researched_at, updated_at: new Date().toISOString() }));
    const co = await sb.from("radar_competitors").upsert(comps, { onConflict: "slug" }).select("id,slug");
    if (co.error) throw co.error;
    const cid = new Map(co.data.map((c) => [c.slug, c.id]));
    const support = R.competitors.flatMap((c) => Object.entries(c.support).filter(([k]) => fid.has(k)).map(([k, [status, evidence, note, url]]) => ({ competitor_id: cid.get(c.slug)!, feature_id: fid.get(k)!, status, evidence, note: note || null, source_url: url || null, checked_at: R.researched_at })));
    const su = await sb.from("radar_support").upsert(support, { onConflict: "competitor_id,feature_id" });
    if (su.error) throw su.error;
    const [{ data: oldF }, { data: oldS }, { data: oldO }] = await Promise.all([
      sb.from("radar_findings").select("competitor_id,text"), sb.from("radar_sources").select("competitor_id,url"), sb.from("radar_opportunities").select("title"),
    ]);
    const hasF = new Set((oldF ?? []).map((f) => `${f.competitor_id}|${f.text}`)), hasS = new Set((oldS ?? []).map((s) => `${s.competitor_id}|${s.url}`)), hasO = new Set((oldO ?? []).map((o) => o.title));
    const findings = [...R.competitors.flatMap((c) => c.findings.map((f) => [cid.get(c.slug)!, ...f] as const)), ...R.market_findings.map((f) => [null, ...f] as const)]
      .filter(([c, , text]) => !hasF.has(`${c}|${text}`)).map(([competitor_id, kind, text, evidence, source_url]) => ({ competitor_id, kind, text, evidence, source_url, found_at: R.researched_at }));
    const sources = [...R.competitors.flatMap((c) => c.sources.map((s) => [cid.get(c.slug)!, ...s] as const)), ...R.market_sources.map((s) => [null, ...s] as const)]
      .filter(([c, url]) => !hasS.has(`${c}|${url}`)).map(([competitor_id, url, title, kind, note]) => ({ competitor_id, url, title, kind, note: note || null, accessed_at: R.researched_at }));
    const opps = R.opportunities.filter((o) => !hasO.has(o.title)).map((o) => ({ ...o, identified_at: R.researched_at }));
    for (const [table, rows] of [["radar_findings", findings], ["radar_sources", sources], ["radar_opportunities", opps]] as const) {
      if (rows.length) { const r = await sb.from(table).insert(rows as never); if (r.error) throw r.error; }
    }
    revalidatePath("/radar", "layout");
    return { ok: true, message: `Pesquisa de ${R.researched_at.split("-").reverse().join("/")} importada: ${comps.length} concorrentes, ${feats.length} funcionalidades, ${support.length} evidências, ${sources.length} fontes novas.` };
  } catch (e) { return fail(e); }
}

/** Define (ou remove, se vazio) o percentual de comissão de um parceiro de indicação. */
export async function setReferralCommission(fd: FormData): Promise<void> {
  const { sb } = await requireRadarAdmin();
  const p = z.object({ user: z.string().uuid(), pct: z.string().trim().max(6) }).safeParse(formObject(fd));
  if (!p.success) return;
  const raw = p.data.pct.replace(",", ".");
  const pct = raw === "" ? null : Number(raw);
  if (pct !== null && (!Number.isFinite(pct) || pct < 0 || pct > 100)) return;
  await sb.rpc("admin_set_referral_commission", { p_user: p.data.user, p_pct: pct });
  revalidatePath("/radar/indicacoes");
}
