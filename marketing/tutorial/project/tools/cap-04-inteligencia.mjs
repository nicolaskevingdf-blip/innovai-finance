// Capítulos 8 e 9: Inteligência Innovai (captura por texto, assistente, insights, regras) e nota fiscal por foto.
import path from "node:path";
import { open, login, shot, card, OUT } from "./capture-lib.mjs";
const { browser, page: p } = await open();
await login(p);
const ws = p.url();
const go = (s) => p.goto(`${ws}/${s}`, { waitUntil: "networkidle" });
const btn = (n) => p.getByRole("button", { name: n }).first();

await go("inteligencia");
await shot(p, "ia/visao-geral", {
  painel: card(p, "Adicionar informação financeira"), foto: btn(/Fotografar documento/), arquivo: btn(/Imagem ou PDF/), escrever: btn(/Escrever/), falar: p.getByRole("button", { name: /Falar|Voz/ }).first(),
  extrato: btn(/Importar extrato/), caixa: card(p, "Caixa de entrada"), regras: card(p, "Regras inteligentes"), abas: p.getByText("Visão geral", { exact: true }).first().locator(".."),
});

// escrever um lançamento em linguagem natural
await btn(/Escrever/).click();
await p.fill("input[aria-label='Mensagem do lançamento']", "ontem gastei 45 reais de uber");
await shot(p, "ia/escrever", { campo: "input[aria-label='Mensagem do lançamento']", enviar: btn("Enviar") });
await btn("Enviar").click();
await p.waitForURL(/inteligencia\/caixa\/[0-9a-f-]{36}/, { timeout: 30000 });
await p.waitForTimeout(1200);
await shot(p, "ia/escrever-revisao", { rapido: "[data-testid=quick-launch]", lancar: p.getByRole("button", { name: "Lançar", exact: true }), ajustar: btn(/Ajustar informações/), mensagem: p.getByText("ontem gastei 45 reais de uber").first() });
await p.getByRole("button", { name: "Lançar", exact: true }).click();
await p.waitForURL(/confirmado/, { timeout: 30000 }).catch(() => {});
await p.waitForTimeout(1200);
await shot(p, "ia/escrever-confirmado", { status: p.getByText(/Confirmado/).first() });

// nota fiscal por foto (cupom fictício)
await go("inteligencia");
await shot(p, "nota/antes", { foto: btn(/Fotografar documento/) });
await p.setInputFiles("[data-testid=capture-file]", path.join(OUT, "demo-cupom.jpg"));
await p.waitForTimeout(250);
await shot(p, "nota/lendo", { status: "[role=status]" }, { wait: 50 });
await p.waitForURL(/inteligencia\/caixa\/[0-9a-f-]{36}/, { timeout: 60000 });
await p.waitForTimeout(1500);
await shot(p, "nota/revisao", {
  rapido: "[data-testid=quick-launch]", lancar: p.getByRole("button", { name: "Lançar", exact: true }), ajustar: btn(/Ajustar informações/),
  documento: p.locator("img").first(), itens: p.getByText(/Arroz tipo 1/).first().locator("xpath=ancestor::*[contains(@class,'card')][1]"),
}, { full: true });
await shot(p, "nota/revisao-tela", { rapido: "[data-testid=quick-launch]", lancar: p.getByRole("button", { name: "Lançar", exact: true }), ajustar: btn(/Ajustar informações/) });
await btn(/Ajustar informações/).click(); await p.waitForTimeout(600);
const form = p.locator("form").filter({ has: p.locator("input[name=amount]") }).last();
await shot(p, "nota/ajustar", { form, valor: "input[name=amount]", categoria: form.locator("label").filter({ hasText: "Categoria" }).first(), pagoCom: form.locator("label").filter({ hasText: "Pago com" }).first(), confirmar: btn(/Confirmar lançamento/) }, { full: true });
await form.locator("label").filter({ hasText: "Pago com" }).first().locator("select").selectOption({ label: "Conta corrente" }).catch(() => {});
await btn(/Confirmar lançamento/).click();
await p.waitForURL(/confirmado/, { timeout: 30000 }).catch(() => {});
await p.waitForTimeout(1500);
await shot(p, "nota/confirmado", { status: p.getByText(/Confirmado/).first() });


// assistente e insights
await go("inteligencia/insights");
await shot(p, "ia/insights", { filtros: p.getByText("Prioridade alta").first().locator(".."), primeiro: p.locator("article, .card").filter({ hasText: "orçamento" }).first(), assistente: card(p, "Assistente financeiro") });
const asks = ["Quanto gastei este mês?", "Quanto tenho comprometido nos cartões?", "Quanto posso gastar até o fim do mês?"];
const a = card(p, "Assistente financeiro");
for (const [i, q] of asks.entries()) {
  await a.locator("input").fill(q);
  await a.locator("input").press("Enter");
  await p.waitForTimeout(2500);
  await shot(p, `ia/assistente-${i + 1}`, { assistente: a });
}
await a.scrollIntoViewIfNeeded();
await shot(p, "ia/assistente-full", { assistente: a }, { full: true });

await go("inteligencia/regras");
await shot(p, "ia/regras", { padroes: card(p, "Padrões encontrados"), criar: btn(/Criar regra/), nova: btn(/Nova regra/) });
await btn(/Criar regra/).click(); await p.waitForTimeout(1500);
await shot(p, "ia/regras-criada", { ativas: card(p, "Regras ativas") });
await browser.close();

// celular: fotografar nota
const m = await open({ mobile: true });
await login(m.page);
await m.page.goto(ws.replace(/^https?:\/\/[^/]+/, "http://127.0.0.1:3000") + "/inteligencia", { waitUntil: "networkidle" });
await shot(m.page, "nota/celular-inteligencia", { foto: m.page.getByRole("button", { name: /Fotografar documento/ }) });
await m.browser.close();
