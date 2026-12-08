"use server";
import { createClient } from "@/lib/supabase/server";

/** Marca que a pessoa já viu (ou dispensou) o vídeo de boas-vindas, para não abrir de novo. */
export async function markTutorialSeen() {
  const sb = await createClient();
  const { data } = await sb.auth.getUser();
  if (!data.user) return;
  await sb.from("profiles").update({ tutorial_seen_at: new Date().toISOString() }).eq("id", data.user.id);
}
