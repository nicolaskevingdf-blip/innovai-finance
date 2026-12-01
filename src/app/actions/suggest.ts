"use server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getWorkspace } from "@/lib/data/workspace";
import { categorize, loadLearning } from "@/lib/intelligence/server";
import { merchantKey } from "@/lib/intelligence/categorize";

/**
 * Sugestão para o lançamento manual, só com dados do próprio ambiente (regras e histórico; sem IA, sem custo).
 * Nada é gravado: o formulário apenas pré-seleciona e o usuário confirma.
 */
export async function suggestForDescription(wsId: string, description: string, type: "income" | "expense") {
  const ws = z.string().uuid().safeParse(wsId), d = z.string().trim().min(3).max(140).safeParse(description);
  if (!ws.success || !d.success || !["income", "expense"].includes(type)) return null;
  const ctx = await getWorkspace(ws.data);
  if (!ctx.canOperate) return null;
  const sb = await createClient();
  const L = await loadLearning(sb, ws.data);
  const r = categorize(L, { text: d.data, type });
  if (!r.categoryId || (r.source !== "regra" && r.source !== "historico")) return null;
  return { categoryId: r.categoryId, reason: r.reason, accountId: r.lastSource?.accountId ?? null, cardId: r.lastSource?.cardId ?? null };
}

/** Descrições usadas recentemente neste ambiente (para completar o campo enquanto digita). */
export async function recentDescriptions(wsId: string): Promise<string[]> {
  const ws = z.string().uuid().safeParse(wsId);
  if (!ws.success) return [];
  const sb = await createClient();
  const { data } = await sb.from("transactions").select("description").eq("workspace_id", ws.data).in("type", ["income", "expense"]).order("created_at", { ascending: false }).limit(300);
  const seen = new Map<string, string>();
  for (const t of data ?? []) {
    const clean = (t.description as string).replace(/\s*\(\d+\/\d+\)$/, "").replace(/^Estorno: /, "").trim();
    const k = merchantKey(clean);
    if (k && !seen.has(k)) seen.set(k, clean);
    if (seen.size >= 40) break;
  }
  return [...seen.values()];
}
