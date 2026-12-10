import "server-only";
import { headers } from "next/headers";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Registra IP e horário da entrada (Marco Civil, art. 15). Nunca impede o login se falhar. */
export async function recordAccess(sb: SupabaseClient, event: "login" | "email_link" | "oauth") {
  try {
    const h = await headers();
    const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || "";
    await sb.rpc("log_access", { p_ip: ip, p_event: event });
  } catch { /* registro não pode bloquear o acesso */ }
}
