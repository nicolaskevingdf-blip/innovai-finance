// Capítulo 4: movimentações — criar despesa e receita, editar, estornar/excluir, filtros, exportação e histórico.
import { open, login, shot, BASE } from "./capture-lib.mjs";
const { browser, page: p } = await open();
await login(p);
const ws = p.url();
const sheet = "dialog[open]";
const openNew = async () => { await p.getByRole("button", { name: "Novo lançamento" }).first().click(); await p.waitForSelector(sheet); await p.waitForTimeout(500); };
const field = (label) => p.locator(sheet).locator("label").filter({ hasText: label }).first();

await p.goto(ws + "/movimentacoes", { waitUntil: "networkidle" });
await shot(p, "mov/lista", {
  busca: "input[name=q], input[placeholder*='Buscar']", filtros: p.getByText("Filtros").first(), exportar: p.getByRole("button", { name: /Exportar/ }).or(p.getByRole("link", { name: /Exportar/ })),
  documento: p.getByRole("button", { name: /Adicionar com documento/ }).or(p.getByRole("link", { name: /Adicionar com documento/ })), novo: p.getByRole("button", { name: /^Novo$/ }),
  totais: p.getByText("Receitas", { exact: true }).first().locator("xpath=ancestor::div[contains(@class,'card')][1]/.."),
  lista: p.locator("ul, [role=list]").first(),
});

// nova despesa
await openNew();
await shot(p, "mov/novo-vazio", {
  sheet, rapido: p.locator(sheet).getByPlaceholder(/gastei 85/), tipos: p.locator(sheet).getByRole("button", { name: "Despesa" }).locator(".."),
  valor: `${sheet} input[name=amount]`, descricao: `${sheet} input[name=description]`, categoria: field("Categoria"), pagoCom: field("Pago com"), data: field("Data"), situacao: p.locator(sheet).getByText("Situação").locator(".."),
});
await p.fill(`${sheet} input[name=amount]`, "64,90");
await p.fill(`${sheet} input[name=description]`, "Farmácia");
await p.locator(`${sheet} input[name=description]`).blur();
await p.waitForTimeout(1500);
await shot(p, "mov/novo-preenchido", {
  valor: `${sheet} input[name=amount]`, descricao: `${sheet} input[name=description]`, dica: "[data-testid=history-hint]",
  categoria: field("Categoria"), pagoCom: field("Pago com"), data: field("Data"), salvar: p.locator(sheet).getByRole("button", { name: /Salvar|Registrar|Lançar/ }).last(),
});
await p.locator(sheet).getByRole("button", { name: /Parcelas, recorrência/ }).click();
await p.waitForTimeout(300);
await shot(p, "mov/novo-opcoes", { parcelas: field("Parcelas"), mais: p.locator(sheet).getByRole("button", { name: /Menos opções/ }) });
await p.locator(sheet).getByRole("button", { name: /Menos opções/ }).click();
await p.locator(sheet).getByRole("button", { name: /Salvar|Registrar|Lançar/ }).last().click();
await p.waitForTimeout(1800);
await shot(p, "mov/novo-salvo", { sheet, aviso: "[role=status]" });
await p.keyboard.press("Escape"); await p.waitForTimeout(500);
await p.reload({ waitUntil: "networkidle" });
await shot(p, "mov/lista-com-novo", { linha: p.getByText("Farmácia", { exact: true }).first().locator("xpath=ancestor::*[self::li or self::button or self::a][1]") });

// nova receita
await openNew();
await p.locator(sheet).getByRole("button", { name: "Receita", exact: true }).click();
await p.fill(`${sheet} input[name=amount]`, "1.200,00");
await p.fill(`${sheet} input[name=description]`, "Projeto de design (freela)");
await p.locator(`${sheet} input[name=description]`).blur();
await p.waitForTimeout(1500);
await shot(p, "mov/receita", { tipos: p.locator(sheet).getByRole("button", { name: "Receita", exact: true }).locator(".."), valor: `${sheet} input[name=amount]`, categoria: field("Categoria"), recebido: field("Recebido em"), situacao: p.locator(sheet).getByText("Situação").locator("..") });
await p.locator(sheet).getByRole("button", { name: /Salvar|Registrar|Lançar/ }).last().click();
await p.waitForTimeout(1800);
await p.keyboard.press("Escape"); await p.waitForTimeout(400);
await p.reload({ waitUntil: "networkidle" });

// detalhes / editar / estornar
await p.getByText("Restaurante", { exact: true }).first().click();
await p.waitForSelector(sheet); await p.waitForTimeout(500);
await shot(p, "mov/detalhe", { sheet, abas: p.locator(sheet).getByRole("button", { name: "Detalhes" }).locator("..") });
await p.locator(sheet).getByRole("button", { name: "Editar" }).click(); await p.waitForTimeout(400);
await shot(p, "mov/editar", { sheet, salvar: p.locator(sheet).getByRole("button", { name: /Salvar/ }).last(), excluir: p.locator(sheet).getByRole("button", { name: /^Excluir$/ }) });
await p.locator(sheet).getByRole("button", { name: "Estornar" }).click(); await p.waitForTimeout(400);
await shot(p, "mov/estornar", { sheet });
await p.keyboard.press("Escape"); await p.waitForTimeout(400);

// filtros
await p.getByText("Filtros").first().click(); await p.waitForTimeout(500);
await shot(p, "mov/filtros", { filtros: "form:has(select), details[open]" });

// histórico de alterações
await p.goto(ws + "/historico", { waitUntil: "networkidle" });
await shot(p, "mov/historico", { abas: p.getByRole("button", { name: "Lançamentos" }).first().locator("..") });
await browser.close();

// celular: botão + e formulário
const m = await open({ mobile: true });
await login(m.page);
await m.page.goto(ws.replace(/^https?:\/\/[^/]+/, BASE) + "/movimentacoes", { waitUntil: "networkidle" });
await shot(m.page, "mov/celular-lista", { fab: m.page.getByRole("button", { name: "Novo lançamento" }).last() });
await m.page.getByRole("button", { name: "Novo lançamento" }).last().click(); await m.page.waitForSelector(sheet); await m.page.waitForTimeout(600);
await m.page.fill(`${sheet} input[name=amount]`, "64,90"); await m.page.fill(`${sheet} input[name=description]`, "Farmácia");
await m.page.locator(`${sheet} input[name=description]`).blur(); await m.page.waitForTimeout(1200);
await shot(m.page, "mov/celular-form", { valor: `${sheet} input[name=amount]` });
await m.browser.close();
