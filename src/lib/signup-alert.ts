import { errorKind, logEvent } from "./log";

/**
 * Aviso por e-mail ao dono da plataforma quando alguém novo se cadastra (via API do Resend).
 * Desligado enquanto RESEND_API_KEY ou SIGNUP_ALERT_TO não estiverem configurados.
 * Leva só o nome e o horário do cadastro (sem e-mail, senha ou dados financeiros).
 */
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export async function sendSignupAlert(name: string, siteUrl: string): Promise<void> {
  const key = process.env.RESEND_API_KEY, to = process.env.SIGNUP_ALERT_TO;
  if (!key || !to) return;
  const from = process.env.SIGNUP_ALERT_FROM || "Innovai Finance <onboarding@resend.dev>";
  const when = new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" });
  const panel = `${siteUrl.replace(/\/$/, "")}/radar/uso`;
  const safe = esc(name.slice(0, 80));
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from, to: to.split(",").map((s) => s.trim()).filter(Boolean),
        subject: `Novo cadastro no Innovai: ${name.slice(0, 80)}`,
        text: `${name} acabou de criar uma conta no Innovai Finance (${when}).\n\nVeja o painel: ${panel}`,
        html: `<p><b>${safe}</b> acabou de criar uma conta no Innovai Finance (${when}).</p><p><a href="${panel}">Abrir o painel Uso do app</a></p>`,
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) logEvent("warn", "signup_alert_failed", { status: res.status });
  } catch (e) {
    logEvent("warn", "signup_alert_failed", errorKind(e));
  }
}
