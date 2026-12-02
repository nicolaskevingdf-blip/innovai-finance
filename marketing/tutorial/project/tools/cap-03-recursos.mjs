// Capítulos 5, 6, 7, 11 e 12: contas, cartões, dívidas, patrimônio, categorias, planejamento, metas,
// relatórios, configurações, compartilhar e minha conta.
import { open, login, shot, card, BASE } from "./capture-lib.mjs";
const { browser, page: p } = await open();
await login(p);
const ws = p.url();
const sheet = "dialog[open]";
const go = (s) => p.goto(`${ws}/${s}`, { waitUntil: "networkidle" });
const btn = (n) => p.getByRole("button", { name: n }).first();

if (!process.env.FROM_REL) {
// contas
await go("contas");
await shot(p, "rec/contas", { total: card(p, "Saldo total"), novo: btn(/Nova conta/), lista: p.getByText("Conta corrente").first().locator("xpath=ancestor::*[contains(@class,'card')][1]") });
await btn(/Nova conta/).click(); await p.waitForSelector(sheet); await p.waitForTimeout(400);
await shot(p, "rec/conta-nova", { sheet });
await p.keyboard.press("Escape"); await p.waitForTimeout(300);
await p.getByText("Conta corrente").first().click(); await p.waitForLoadState("networkidle");
await shot(p, "rec/conta-extrato", {});

// cartões
await go("cartoes");
await shot(p, "rec/cartoes", {
  resumo: card(p, "fecha dia"), limite: p.getByText("Limite", { exact: true }).first(), disponivel: p.getByText("Disponível", { exact: true }).first(),
  fatura: card(p, "Pagar fatura"), pagar: btn(/Pagar fatura/), meses: p.getByText("dez/26").first().locator(".."), compromisso: card(p, "Compromisso nos próximos meses"),
}, { full: true });
await btn(/Pagar fatura/).click(); await p.waitForSelector(sheet); await p.waitForTimeout(400);
await shot(p, "rec/cartao-pagar", { sheet });
await p.keyboard.press("Escape"); await p.waitForTimeout(300);
await btn(/Novo cartão/).click(); await p.waitForSelector(sheet); await p.waitForTimeout(400);
await shot(p, "rec/cartao-novo", { sheet });
await p.keyboard.press("Escape");

// dívidas e patrimônio
await go("dividas");
await shot(p, "rec/dividas", { divida: card(p, "Financiamento do carro"), resumo: card(p, "Total em aberto") });
await go("patrimonio");
await shot(p, "rec/patrimonio", { liquido: p.getByText("Patrimônio líquido estimado").locator("xpath=ancestor::*[contains(@class,'card')][1]") }, { full: true });

// categorias
await go("categorias");
await shot(p, "org/categorias", { abas: p.getByText("Despesas", { exact: true }).first().locator(".."), alimentacao: p.getByText("Alimentação", { exact: true }).first().locator("xpath=ancestor::li[1] | ancestor::div[contains(@class,'border')][1]"), nova: btn(/^Nova$/) });
await btn(/^Nova$/).click(); await p.waitForSelector(sheet); await p.waitForTimeout(400);
await shot(p, "org/categoria-nova", { sheet });
await p.keyboard.press("Escape");

// planejamento e metas
await go("planejamento");
await shot(p, "plan/planejamento", {
  resumo: card(p, "Renda prevista"), barra: p.getByText("Planejado x realizado"), projecao: card(p, "Projeção de gastos"),
  categorias: card(p, "Orçamento por categoria"), moradia: p.getByText("Moradia", { exact: true }).first().locator(".."), editar: btn(/Editar planejamento/),
}, { full: true });
await btn(/Editar planejamento/).click(); await p.waitForTimeout(800);
await shot(p, "plan/planejamento-editar", { sheet });
await p.keyboard.press("Escape");
await go("metas");
await shot(p, "plan/metas", {
  aviso: p.getByText(/Nos últimos 3 meses/).first(), reserva: card(p, "Reserva de emergência"), viagem: card(p, "Viagem de férias"),
  aporte: btn(/Registrar aporte/), nova: btn(/Nova meta/),
});
await btn(/Registrar aporte/).click(); await p.waitForSelector(sheet); await p.waitForTimeout(400);
await shot(p, "plan/meta-aporte", { sheet });
await p.keyboard.press("Escape"); await p.waitForTimeout(300);
await btn(/Nova meta/).click(); await p.waitForSelector(sheet); await p.waitForTimeout(400);
await shot(p, "plan/meta-nova", { sheet });
await p.keyboard.press("Escape");

}
// relatórios
await go("relatorios");
await shot(p, "rel/relatorios", {
  periodos: p.getByText("Este mês", { exact: true }).first().locator(".."), exportar: btn(/Exportar PDF/).locator(".."), resumo: card(p, "Receitas").locator(".."), evolucao: card(p, "Evolução mensal"),
}, { full: true });
await p.getByText("3 meses", { exact: true }).first().click(); await p.waitForLoadState("networkidle"); await p.waitForTimeout(800);
await shot(p, "rel/relatorios-3m", { periodos: p.getByText("Este mês", { exact: true }).first().locator(".."), categorias: card(p, "Despesas por categoria"), resultado: card(p, "Resultado gerencial") }, { full: true });

// configurações, compartilhar, conta
await go("configuracoes");
await shot(p, "cfg/configuracoes", { alertas: p.getByText(/Alertas de orçamento/).first().locator(".."), minimo: p.getByText(/Saldo mínimo desejado/).first().locator(".."), insights: p.getByText(/Frequência dos insights/).first().locator(".."), plano: card(p, "Plano") });
await go("usuarios");
await shot(p, "cfg/compartilhar", { convidar: btn(/Convidar/), perfis: card(p, "O que cada perfil pode fazer") });
await btn(/Convidar/).click(); await p.waitForSelector(sheet); await p.waitForTimeout(400);
await shot(p, "cfg/convidar", { sheet });
await p.keyboard.press("Escape");
await p.goto(BASE + "/conta", { waitUntil: "networkidle" });
await shot(p, "cfg/conta", { perfil: card(p, "Perfil"), ambientes: card(p, "Ambientes"), dados: card(p, "Privacidade") }, { full: true });
await browser.close();
