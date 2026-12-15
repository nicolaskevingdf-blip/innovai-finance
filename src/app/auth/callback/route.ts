import { safeNext } from "@/lib/safe-next";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { recordAccess } from "@/lib/access-log";
import { claimReferral } from "@/lib/referral";

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const nextParam = url.searchParams.get("next") ?? "/inicio";
  const next = safeNext(nextParam);
  if (code) {
    const sb = await createClient();
    const { error } = await sb.auth.exchangeCodeForSession(code);
    if (!error) { await recordAccess(sb, "oauth"); await claimReferral(sb); return NextResponse.redirect(new URL(next, url.origin)); }
  }
  return NextResponse.redirect(new URL("/entrar?erro=link", url.origin));
}
