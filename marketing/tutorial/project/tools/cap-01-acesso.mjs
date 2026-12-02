// Capítulos 2 e 3: site, cadastro, onboarding (conta nova "ana.tutorial") e painel (conta de demonstração).
import { open, login, shot, BASE, card as cardOf } from "./capture-lib.mjs";
const { browser, page: p } = await open();

if (!process.env.SKIP_SIGNUP) {
// site público
await p.goto(BASE + "/");
await shot(p, "acesso/site", { cta: p.getByRole("link", { name: /criar|começar|cadastr/i }), entrar: p.getByRole("link", { name: /entrar/i }) });
await p.goto(BASE + "/entrar");
await shot(p, "acesso/entrar", { form: "form", email: "input[name=email]", senha: "input[name=password]", botao: "button[type=submit]" });

// cadastro (dados fictícios)
await p.goto(BASE + "/cadastro");
await shot(p, "acesso/cadastro-vazio", { form: "form" });
await p.fill("input[name=name]", "Ana Souza");
await p.fill("input[name=email]", "ana.tutorial@exemplo.com");
await p.fill("input[name=password]", "senha-ficticia-123");
await p.check("input[name=terms]");
await shot(p, "acesso/cadastro-preenchido", { nome: "input[name=name]", email: "input[name=email]", senha: "input[name=password]", termos: "input[name=terms]", botao: "button[type=submit]" });
await p.click("button[type=submit]");
await p.waitForURL(/onboarding/, { timeout: 30000 });
await shot(p, "acesso/onb-1-tipo", { pessoal: p.getByRole("button", { name: /^Finanças pessoais/ }), empresa: p.getByRole("button", { name: /^Finanças da empresa/ }) });
await p.getByRole("button", { name: /^Finanças pessoais/ }).click();
await p.getByRole("button", { name: "Continuar" }).waitFor();
await p.locator("button", { hasText: /reserva/i }).first().click().catch(() => {});
await p.locator("button", { hasText: /dívida|economizar|organizar/i }).first().click().catch(() => {});
await shot(p, "acesso/onb-2-sobre", { continuar: p.getByRole("button", { name: "Continuar" }) });
await p.getByRole("button", { name: "Continuar" }).click();
await p.fill("input[name=income]", "6.800,00").catch(() => {});
await shot(p, "acesso/onb-3-renda", { renda: "input[name=income]", continuar: p.getByRole("button", { name: "Continuar" }) });
await p.getByRole("button", { name: "Continuar" }).click();
await p.fill("input[name=account_name]", "Conta corrente"); await p.fill("input[name=account_balance]", "3.200,00");
await p.click("summary");
await p.fill("input[name=card_name]", "Cartão principal"); await p.fill("input[name=card_limit]", "6.000,00"); await p.fill("input[name=card_closing]", "5"); await p.fill("input[name=card_due]", "12");
await shot(p, "acesso/onb-4-conta", { conta: "input[name=account_name]", saldo: "input[name=account_balance]", cartao: "details", comecar: p.getByRole("button", { name: "Começar a usar" }) });
await p.getByRole("button", { name: "Começar a usar" }).click();
await p.waitForURL(/\/w\/[0-9a-f-]{36}$/, { timeout: 30000 });
await shot(p, "acesso/primeiro-painel", { guia: cardOf(p, "Vamos preparar sua Innovai") });

}
// conta de demonstração com histórico
await p.context().clearCookies();
await login(p);
const ws = p.url();
await p.goto(ws, { waitUntil: "networkidle" });
// fecha o guia de primeiros passos para mostrar o painel "em uso"
const close = p.getByRole("button", { name: /ocultar|fechar/i }).first();
await shot(p, "painel/topo", {
  sidebar: "aside", menu: "aside nav", novo: p.getByRole("button", { name: "Novo lançamento" }),
  ambiente: p.locator("aside").getByRole("button").first(),
  guia: cardOf(p, "Vamos preparar sua Innovai"),
});
if (await close.isVisible().catch(() => false)) await close.click();
await p.waitForTimeout(600);
const card = (t) => cardOf(p, t);
await shot(p, "painel/painel", {
  saldo: card("Saldo disponível estimado"), saldoValor: p.getByText("Saldo disponível estimado").locator("xpath=following::*[contains(@class,'num')][1]"),
  total: p.getByText("Saldo total", { exact: true }), comprometido: p.getByText("Comprometido", { exact: true }), previsto: p.getByText("Saldo previsto", { exact: true }), bancario: p.getByText("Saldo bancário", { exact: true }),
  entradas: card("Entradas"), saidas: card("Saídas"), saldoMes: card("Saldo do mês"), orcamento: card("Orçamento do mês"), metas: card("Metas"), cartoes: card("Cartões"), contas: p.getByText("Contas", { exact: true }).last(), insights: p.getByText("Inteligência Innovai").last(), compromissos: p.getByText("Compromissos por mês"),
  evolucao: card("Evolução financeira"), proximas: card("Próximas contas"),
}, { full: true });
// explicação do indicador
await p.getByText("Saldo disponível estimado").locator("xpath=following::button[@aria-label='O que é este indicador?'][1]").click();
await shot(p, "painel/explicacao", { pop: "[data-testid=help-pop]", saldo: card("Saldo disponível estimado") });
await p.keyboard.press("Escape");
// visão celular do painel
await browser.close();
const m = await open({ mobile: true });
await login(m.page);
await m.page.goto(ws.replace(/^https?:\/\/[^/]+/, BASE), { waitUntil: "networkidle" });
await shot(m.page, "painel/celular", { barra: "nav[aria-label='Navegação principal']", fab: m.page.getByRole("button", { name: "Novo lançamento" }).last() });
await shot(m.page, "painel/celular-full", {}, { full: true });
await m.browser.close();
