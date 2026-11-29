import "server-only";
import { cache } from "react";
import { createClient } from "../supabase/server";
import type { InboxRow, InboxStatus } from "./types";

export const OPEN: InboxStatus[] = ["pending", "processing", "ready", "error"];
const COLS = "id, kind, status, input_text, classification, title, amount, occurred_on, confidence, engine, suggestion, error, transaction_id, confirmed_count, received_at, processed_at, confirmed_at, created_by";

export async function loadInbox(ws: string, f: { status?: "abertos" | "confirmados" | "descartados" | "todos"; kind?: string; q?: string; limit?: number } = {}) {
  const sb = await createClient();
  let s = sb.from("inbox_items").select(COLS).eq("workspace_id", ws);
  if (!f.status || f.status === "abertos") s = s.in("status", OPEN);
  else if (f.status === "confirmados") s = s.eq("status", "confirmed");
  else if (f.status === "descartados") s = s.eq("status", "discarded");
  if (f.kind && ["document", "text", "voice", "statement"].includes(f.kind)) s = s.eq("kind", f.kind);
  const q = (f.q ?? "").trim().replace(/[%_,()]/g, " ").slice(0, 60);
  if (q) s = s.or(`title.ilike.%${q}%,input_text.ilike.%${q}%`);
  const { data } = await s.order("received_at", { ascending: false }).limit(f.limit ?? 100);
  return (data ?? []) as InboxRow[];
}

export const inboxCounts = cache(async (ws: string) => {
  const sb = await createClient();
  const { data } = await sb.from("inbox_items").select("status").eq("workspace_id", ws).in("status", OPEN).limit(1000);
  const rows = data ?? [];
  return { open: rows.length, review: rows.filter((r) => r.status === "ready").length, error: rows.filter((r) => r.status === "error" || r.status === "pending").length };
});

export async function loadInboxItem(ws: string, id: string) {
  const sb = await createClient();
  const [{ data }, { data: atts }] = await Promise.all([
    sb.from("inbox_items").select(COLS).eq("workspace_id", ws).eq("id", id).maybeSingle(),
    sb.from("attachments").select("id, file_name, mime_type, size_bytes, transaction_id").eq("workspace_id", ws).eq("inbox_item_id", id),
  ]);
  return data ? { item: data as InboxRow, attachments: atts ?? [] } : null;
}

export async function loadRules(ws: string) {
  const sb = await createClient();
  const { data } = await sb.from("category_rules").select("id, match_field, pattern, label, tx_type, category_id, active, origin, hits, last_used_at, created_at").eq("workspace_id", ws).order("active", { ascending: false }).order("hits", { ascending: false }).order("created_at", { ascending: false });
  return data ?? [];
}
