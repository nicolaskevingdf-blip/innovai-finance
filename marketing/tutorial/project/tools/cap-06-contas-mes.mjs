// Contas do mês: vencimentos do mês (contas + total das faturas) e previsão do próximo mês.
import { open, login, shot, card } from "./capture-lib.mjs";
const { browser, page: p } = await open();
await login(p);
const ws = p.url();
await p.goto(`${ws}/contas-do-mes`, { waitUntil: "networkidle" });
const atalhos = p.getByText("Próximo mês", { exact: true }).locator("..");
await shot(p, "rec/contas-mes", {
  resumo: card(p, "Total do mês"), atalhos, vencimentos: card(p, "Vencimentos"),
  fatura: p.locator("a").filter({ hasText: /^Fatura / }).first(), conta: p.getByRole("button").filter({ hasText: "Aluguel" }).first(),
  nova: p.getByRole("button", { name: /Conta a pagar/ }).first(),
}, { full: true });
const prox = await p.getByText("Próximo mês", { exact: true }).getAttribute("href");
await p.goto(new URL(prox, p.url()).href, { waitUntil: "networkidle" }); await p.waitForTimeout(600);
await shot(p, "rec/contas-mes-proximo", {
  resumo: card(p, "Total do mês"), atalhos: p.getByText("Próximo mês", { exact: true }).locator(".."), aviso: p.getByText(/Previsão com o que já está lançado/).first(),
  vencimentos: card(p, "Vencimentos"), fatura: p.locator("a").filter({ hasText: /^Fatura / }).first(),
}, { full: true });
await browser.close();
