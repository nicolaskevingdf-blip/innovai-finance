import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";

import { REF_COOKIE, normalizeRefCode } from "./referral-code";
export { REF_COOKIE, REF_MAX_AGE, normalizeRefCode, referralLink } from "./referral-code";

export async function readRefCookie(): Promise<string | null> {
  try { return normalizeRefCode((await cookies()).get(REF_COOKIE)?.value); } catch { return null; }
}

/** Vincula a indicação da pessoa logada (login social / link de e-mail). Nunca interrompe o fluxo. */
export async function claimReferral(sb: SupabaseClient): Promise<void> {
  const code = await readRefCookie();
  if (!code) return;
  try { await sb.rpc("claim_referral", { p_code: code }); } catch { /* ignora */ }
}
