import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { createClient } from "../supabase/server";
import type { Evidence, InnovaiStatus, SupportStatus } from "./model";

export interface Competitor {
  id: string; slug: string; name: string; website: string | null; country: string | null; segment: string; audience: string | null;
  summary: string | null; pricing: string | null; plans: { name: string; price?: string; note?: string }[];
  platforms: { ios?: boolean | null | string; android?: boolean | null | string; web?: boolean | null | string };
  strengths: string[]; weaknesses: string[]; differentiators: string[]; opportunities: string[]; tags: string[];
  favorite: boolean; notes: string | null; researched_at: string | null; updated_at: string;
}
export interface Feature { id: string; key: string; grp: string; name: string; description: string | null; innovai: InnovaiStatus; innovai_note: string | null; sort: number }
export interface Support { competitor_id: string; feature_id: string; status: SupportStatus; evidence: Evidence; note: string | null; source_url: string | null; checked_at: string }
export interface Finding { id: string; competitor_id: string | null; kind: "complaint" | "praise"; text: string; evidence: Evidence; source_url: string | null; found_at: string }
export interface Source { id: string; competitor_id: string | null; url: string; title: string | null; kind: string; accessed_at: string; note: string | null }
export interface Rating { id: string; competitor_id: string; criterion: string; score: number; justification: string; evidence: string | null; source_url: string | null; rated_at: string; rater: string; created_at: string }
export interface Opportunity {
  id: string; title: string; description: string | null; problem: string | null; competitors: string[]; evidence: string | null; benefit: string | null;
  differentiator: string | null; complexity: number | null; cost: string | null; impact: number; effort: number; priority: number | null; status: string; identified_at: string; updated_at: string;
}

/** Garante que o usuário é administrador da PLATAFORMA. Para os demais, a área simplesmente não existe (404). */
export const requireRadarAdmin = cache(async () => {
  const sb = await createClient();
  const { data: u } = await sb.auth.getUser();
  if (!u.user) redirect("/entrar?next=/radar");
  const { data } = await sb.rpc("is_platform_admin");
  if (data !== true) notFound();
  return { sb, user: u.user };
});

export const isPlatformAdmin = cache(async () => {
  const sb = await createClient();
  const { data } = await sb.rpc("is_platform_admin");
  return data === true;
});

export const loadRadar = cache(async () => {
  const { sb } = await requireRadarAdmin();
  const [c, f, s, fi, so, r, o] = await Promise.all([
    sb.from("radar_competitors").select("*").order("name"),
    sb.from("radar_features").select("*").order("sort"),
    sb.from("radar_support").select("*"),
    sb.from("radar_findings").select("*").order("found_at", { ascending: false }),
    sb.from("radar_sources").select("*").order("accessed_at", { ascending: false }),
    sb.from("radar_ratings").select("*").order("rated_at", { ascending: false }),
    sb.from("radar_opportunities").select("*").order("priority", { ascending: true, nullsFirst: false }),
  ]);
  return {
    competitors: (c.data ?? []) as Competitor[], features: (f.data ?? []) as Feature[], support: (s.data ?? []) as Support[],
    findings: (fi.data ?? []) as Finding[], sources: (so.data ?? []) as Source[], ratings: (r.data ?? []) as Rating[], opportunities: (o.data ?? []) as Opportunity[],
  };
});

export async function loadRadarLog(limit = 100) {
  const { sb } = await requireRadarAdmin();
  const { data } = await sb.from("radar_log").select("*").order("at", { ascending: false }).limit(limit);
  return (data ?? []) as { id: number; at: string; actor: string | null; entity: string; entity_label: string | null; action: string }[];
}
