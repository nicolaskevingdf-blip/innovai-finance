"use server";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { fail, formObject, type ActionState } from "./_util";
import { safeNext } from "@/lib/safe-next";
import { recordAccess } from "@/lib/access-log";
import { readRefCookie } from "@/lib/referral";

/** Endereço público do app para links de e-mail. Prefira NEXT_PUBLIC_SITE_URL (não depende do cabeçalho da requisição). */
async function siteUrl() {
  const env = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "");
  if (env) return env;
  const h = await headers();
  return h.get("origin") ?? (h.get("host") ? `https://${h.get("host")}` : "");
}

/** Mesma regra de senha no cadastro e na redefinição. */
const passwordRule = z.string().min(8, "A senha deve ter pelo menos 8 caracteres").max(72, "Use no máximo 72 caracteres")
  .regex(/[A-Za-z]/, "Use letras e números").regex(/\d/, "Use letras e números");

function authErrorMessage(error: { code?: string; status?: number; message: string }): string {
  if (error.status === 429 || /rate limit/i.test(error.message)) return "Muitas tentativas. Aguarde alguns minutos e tente novamente.";
  if (error.code === "weak_password" || /pwned|leaked|weak/i.test(error.message)) return "Esta senha é fraca ou já apareceu em vazamentos de dados. Escolha outra.";
  if (error.code === "same_password") return "A nova senha precisa ser diferente da atual.";
  if (error.code === "session_not_found" || /session/i.test(error.message)) return "O link de redefinição expirou. Peça um novo link em “Esqueci minha senha”.";
  return "Não foi possível concluir agora. Tente novamente.";
}

export async function signIn(_: ActionState, fd: FormData): Promise<ActionState> {
  const f = formObject(fd);
  const p = z.object({ email: z.string().email("E-mail inválido"), password: z.string().min(1, "Informe a senha") }).safeParse(f);
  if (!p.success) return fail(p.error);
  const sb = await createClient();
  const { error } = await sb.auth.signInWithPassword(p.data);
  if (error) {
    if (error.code === "email_not_confirmed" || /not confirmed/i.test(error.message))
      return { error: "Seu e-mail ainda não foi confirmado. Abra o e-mail de confirmação que enviamos e clique no link; depois volte aqui e entre normalmente." };
    if (error.status === 429) return { error: "Muitas tentativas. Aguarde alguns minutos e tente novamente." };
    return { error: "E-mail ou senha incorretos." };
  }
  await recordAccess(sb, "login");
  redirect(safeNext(f.next));
}

export async function signUp(_: ActionState, fd: FormData): Promise<ActionState> {
  const p = z.object({
    name: z.string().trim().min(2, "Informe seu nome").max(80),
    email: z.string().email("E-mail inválido"),
    password: passwordRule,
    terms: z.literal("on", { message: "Confirme que tem 18 anos ou mais e aceite os termos e a política de privacidade" }),
  }).safeParse(formObject(fd));
  if (!p.success) return fail(p.error);
  const sb = await createClient();
  const origin = await siteUrl();
  const ref = await readRefCookie();
  const { data, error } = await sb.auth.signUp({ email: p.data.email, password: p.data.password, options: { data: { full_name: p.data.name, ...(ref ? { ref } : {}) }, emailRedirectTo: `${origin}/auth/callback?next=/onboarding` } });
  if (error) {
    if (/registered/i.test(error.message)) return { error: "Este e-mail já possui conta." };
    if (error.status === 429 || /rate limit/i.test(error.message)) return { error: "Muitos cadastros neste momento. Aguarde alguns minutos e tente novamente." };
    if (error.code === "weak_password" || /pwned|leaked|weak/i.test(error.message)) return { error: "Esta senha é fraca ou já apareceu em vazamentos de dados. Escolha outra." };
    return { error: "Não foi possível criar a conta agora. Tente novamente." };
  }
  // Supabase devolve usuário sem identidades quando o e-mail já existe (proteção contra enumeração)
  if (data.user && data.user.identities?.length === 0) return { error: "Este e-mail já possui conta." };
  if (data.session) await recordAccess(sb, "login");
  if (!data.session) return { ok: true, message: "Conta criada! Enviamos um link de confirmação para o seu e-mail. Ao clicar nele, você entra direto na Innovai." };
  redirect("/onboarding");
}

export async function signOut() {
  const sb = await createClient();
  await sb.auth.signOut();
  redirect("/entrar");
}

export async function requestReset(_: ActionState, fd: FormData): Promise<ActionState> {
  const p = z.object({ email: z.string().email("E-mail inválido") }).safeParse(formObject(fd));
  if (!p.success) return fail(p.error);
  const sb = await createClient();
  const origin = await siteUrl();
  await sb.auth.resetPasswordForEmail(p.data.email, { redirectTo: `${origin}/auth/callback?next=/recuperar-senha/nova` });
  // resposta idêntica exista ou não o e-mail (evita enumeração)
  return { ok: true, message: "Se houver uma conta com este e-mail, você receberá um link para redefinir a senha." };
}

export async function updatePassword(_: ActionState, fd: FormData): Promise<ActionState> {
  const p = z.object({ password: passwordRule }).safeParse(formObject(fd));
  if (!p.success) return fail(p.error);
  const sb = await createClient();
  const { error } = await sb.auth.updateUser({ password: p.data.password });
  if (error) return { error: authErrorMessage(error) };
  redirect("/inicio");
}

/** Reenvia o e-mail de confirmação de cadastro. Resposta idêntica exista ou não a conta. */
export async function resendConfirmation(_: ActionState, fd: FormData): Promise<ActionState> {
  const p = z.object({ email: z.string().email("E-mail inválido") }).safeParse(formObject(fd));
  if (!p.success) return fail(p.error);
  const sb = await createClient();
  const { error } = await sb.auth.resend({ type: "signup", email: p.data.email, options: { emailRedirectTo: `${await siteUrl()}/auth/callback?next=/onboarding` } });
  if (error && (error.status === 429 || /rate limit/i.test(error.message))) return { error: "Aguarde alguns minutos antes de pedir outro e-mail." };
  return { ok: true, message: "Se houver um cadastro pendente com este e-mail, enviamos um novo link de confirmação. Verifique também a caixa de spam." };
}
