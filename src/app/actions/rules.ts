"use server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getWorkspace } from "@/lib/data/workspace";
import { cleanCnpj, merchantKey } from "@/lib/intelligence/categorize";
import { check, fail, formObject, refresh, type ActionState } from "./_util";

const Base = z.object({
  ws: z.string().uuid(),
  match_field: z.enum(["merchant", "cnpj", "contains"]),
  pattern: z.string().trim().min(2, "Informe o estabelecimento ou a palavra").max(80),
  label: z.string().trim().max(80).optional(),
  tx_type: z.enum(["income", "expense"]).default("expense"),
  category_id: z.string().uuid("Escolha a categoria"),
  origin: z.enum(["manual", "correction"]).default("manual"),
});

const normalizePattern = (field: string, p: string) => (field === "cnpj" ? cleanCnpj(p) : merchantKey(p));

/** Cria uma regra — sempre por decisão explícita do usuário (aceitar a sugestão ou cadastrar). */
export async function createRule(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const f = Base.parse(formObject(fd));
    const ctx = await getWorkspace(f.ws);
    if (!ctx.canWrite) return { error: "Seu perfil não pode criar regras neste ambiente." };
    const pattern = normalizePattern(f.match_field, f.pattern);
    if (f.match_field === "cnpj" && pattern.length !== 14) return { error: "CNPJ inválido." };
    if (pattern.length < 2) return { error: "Use pelo menos uma palavra significativa (ex.: nome do estabelecimento)." };
    const sb = await createClient();
    // o tipo da regra segue o tipo da categoria escolhida (despesa ou receita)
    const { data: c } = await sb.from("categories").select("kind").eq("id", f.category_id).eq("workspace_id", f.ws).maybeSingle();
    if (!c) return { error: "Categoria não encontrada neste ambiente." };
    const { error } = await sb.from("category_rules").upsert({ workspace_id: f.ws, created_by: ctx.userId, match_field: f.match_field, pattern, label: f.label || f.pattern, tx_type: c.kind, category_id: f.category_id, origin: f.origin, active: true },
      { onConflict: "workspace_id,match_field,pattern,tx_type" });
    if (error) throw new Error(error.message);
    // aceita a partir de uma correção: a tela atual mostra a confirmação (sem recarregar e esconder a mensagem)
    if (f.origin !== "correction") refresh(f.ws);
    return { ok: true, message: "Preferência salva. Ela será usada nas próximas sugestões." };
  } catch (e) { return fail(e); }
}

export async function updateRule(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const f = z.object({ ws: z.string().uuid(), id: z.string().uuid(), category_id: z.string().uuid("Escolha a categoria"), pattern: z.string().trim().min(2).max(80), match_field: z.enum(["merchant", "cnpj", "contains"]) }).parse(formObject(fd));
    const ctx = await getWorkspace(f.ws);
    if (!ctx.canWrite) return { error: "Seu perfil não pode alterar regras." };
    const pattern = normalizePattern(f.match_field, f.pattern);
    if (pattern.length < 2 || (f.match_field === "cnpj" && pattern.length !== 14)) return { error: "Padrão inválido." };
    const sb = await createClient();
    const { data: c } = await sb.from("categories").select("kind").eq("id", f.category_id).eq("workspace_id", f.ws).maybeSingle();
    if (!c) return { error: "Categoria não encontrada neste ambiente." };
    check(await sb.from("category_rules").update({ category_id: f.category_id, pattern, match_field: f.match_field, tx_type: c.kind, label: f.match_field === "cnpj" ? null : f.pattern }).eq("id", f.id).eq("workspace_id", f.ws).select("id").single());
    refresh(f.ws);
    return { ok: true, message: "Regra atualizada." };
  } catch (e) { return fail(e); }
}

export async function toggleRule(fd: FormData) {
  const f = z.object({ ws: z.string().uuid(), id: z.string().uuid(), active: z.enum(["true", "false"]) }).parse(formObject(fd));
  const sb = await createClient();
  await sb.from("category_rules").update({ active: f.active === "true" }).eq("id", f.id).eq("workspace_id", f.ws);
  refresh(f.ws);
}

export async function deleteRule(fd: FormData) {
  const f = z.object({ ws: z.string().uuid(), id: z.string().uuid() }).parse(formObject(fd));
  const sb = await createClient();
  await sb.from("category_rules").delete().eq("id", f.id).eq("workspace_id", f.ws);
  refresh(f.ws);
}
