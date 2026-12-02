// Capítulo 10: ambiente empresarial (Café Aroma, fictício).
import { open, login, shot, card } from "./capture-lib.mjs";
const { browser, page: p } = await open();
await login(p);
const sheet = "dialog[open]";
const btn = (n) => p.getByRole("button", { name: n }).first();

// trocar de ambiente
const wsP = p.url();
await p.locator("aside").getByRole("button").first().click(); await p.waitForTimeout(600);
await shot(p, "emp/trocar", { menu: p.getByText("Café Aroma").first().locator("xpath=ancestor::*[self::div or self::ul][2]"), cafe: p.getByText("Café Aroma").first() });
await p.getByText("Café Aroma").first().click();
await p.waitForURL((u) => /\/w\//.test(u.pathname) && !u.href.startsWith(wsP), { timeout: 20000 }); await p.waitForLoadState("networkidle");
const ws = p.url().match(/^(.*\/w\/[0-9a-f-]{36})/)[1];
const go = (s) => p.goto(`${ws}/${s}`, { waitUntil: "networkidle" });
await go("");
const close = p.getByRole("button", { name: /ocultar|fechar/i }).first();
if (await close.isVisible().catch(() => false)) { await close.click(); await p.waitForTimeout(500); }
await shot(p, "emp/painel", {
  ambiente: p.locator("aside").getByRole("button").first(), menu: "aside nav", resultado: card(p, "Resultado estimado do mês"),
  entradas: card(p, "Entradas"), saidas: card(p, "Saídas"), giro: card(p, "Capital de giro"),
}, { full: true });

await go("financeiro");
await shot(p, "emp/financeiro", { abas: p.getByText("Contas a pagar", { exact: true }).first().locator(".."), receita: btn(/^Receita$/), despesa: btn(/^Despesa$/) });
await go("financeiro?aba=pagar");
await shot(p, "emp/pagar", { abas: p.getByText("Contas a pagar", { exact: true }).first().locator("..") });
await go("financeiro?aba=receber");
await shot(p, "emp/receber", {});
await btn(/^Despesa$/).click(); await p.waitForSelector(sheet); await p.waitForTimeout(500);
await p.fill(`${sheet} input[name=amount]`, "2.150,00"); await p.fill(`${sheet} input[name=description]`, "Café em grãos");
await p.locator(`${sheet} input[name=description]`).blur(); await p.waitForTimeout(1200);
await shot(p, "emp/despesa-form", { sheet });
await p.keyboard.press("Escape"); await p.waitForTimeout(300);

await go("caixa");
await shot(p, "emp/caixa", { resumo: card(p, "Saldo inicial"), registrar: btn(/Registrar vendas do dia/), fechar: btn(/Fechar caixa do dia/) });
await btn(/Registrar vendas do dia/).click(); await p.waitForSelector(sheet); await p.waitForTimeout(400);
await p.locator(`${sheet} select[name=category_id]`).selectOption({ label: "Vendas" }).catch(() => {});
for (const [k, v] of [["cash", "420,00"], ["pix", "1.180,00"], ["debit", "960,00"], ["credit", "1.340,00"]]) await p.fill(`${sheet} input[name=m_${k}]`, v);
await shot(p, "emp/vendas-dia", { sheet });
await p.locator(sheet).getByRole("button", { name: /Registrar|Salvar/ }).last().click(); await p.waitForTimeout(2000);
await p.keyboard.press("Escape").catch(() => {}); await go("caixa");
await shot(p, "emp/caixa-com-vendas", { resumo: card(p, "Saldo inicial"), vendas: card(p, "Vendas do dia"), fechar: btn(/Fechar caixa do dia/) });
await btn(/Fechar caixa do dia/).click(); await p.waitForSelector(sheet); await p.waitForTimeout(400);
await shot(p, "emp/fechar-caixa", { sheet });
await p.keyboard.press("Escape");

await go("fluxo");
await shot(p, "emp/fluxo", { periodos: p.getByText("30 dias", { exact: true }).first().locator(".."), resumo: card(p, "Saldo inicial"), grafico: card(p, "Saldo projetado") }, { full: true });
await go("contatos");
await shot(p, "emp/contatos", { lista: p.getByText("Coworking Centro").first().locator("xpath=ancestor::*[contains(@class,'card')][1]") });
await go("documentos");
await shot(p, "emp/documentos", {});
await go("relatorios");
await shot(p, "emp/relatorios", { resumo: card(p, "Receitas"), resultado: card(p, "Resultado gerencial") }, { full: true });
await go("inteligencia/insights");
const a = card(p, "Assistente financeiro");
for (const [i, q] of ["Quanto temos para pagar?", "Como está nosso fluxo de caixa?"].entries()) {
  await a.locator("input").fill(q); await a.locator("input").press("Enter"); await p.waitForTimeout(2500);
  await shot(p, `emp/assistente-${i + 1}`, { assistente: a });
}
await browser.close();
