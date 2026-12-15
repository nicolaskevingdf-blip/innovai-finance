import { safeNext } from "@/lib/safe-next";
import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { logEvent } from "@/lib/log";
import { recordAccess } from "@/lib/access-log";
import { claimReferral } from "@/lib/referral";

/**
 * Destino dos links enviados por e-mail (confirmação de cadastro, redefinição de senha,
 * troca de e-mail, convite). Verifica o token no servidor e já abre a sessão —
 * funciona em qualquer navegador, inclusive o navegador interno do app de e-mail.
 */
const TYPES: EmailOtpType[] = ["signup", "email", "recovery", "email_change", "invite", "magiclink"];

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  const nextParam = url.searchParams.get("next") ?? "/inicio";
  const next = safeNext(nextParam);

  if (tokenHash && type && TYPES.includes(type)) {
    const sb = await createClient();
    const { error } = await sb.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) { await recordAccess(sb, "email_link"); await claimReferral(sb); return NextResponse.redirect(new URL(next, url.origin)); }
    logEvent("warn", "auth.confirm_failed", { type, error: error.code ?? error.name });
  }
  return NextResponse.redirect(new URL("/entrar?erro=link", url.origin));
}
