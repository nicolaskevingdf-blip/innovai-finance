/**
 * Testes de ponta a ponta da Innovai Finance (Playwright).
 * Pré-requisitos: Supabase local (`npx supabase start`) e o app rodando (`npm run build && npm start`).
 * Uso: BASE_URL=http://127.0.0.1:3000 npm run test:e2e
 * Cria usuários de teste próprios a cada execução; não toca em dados existentes.
 */
import { chromium } from "playwright";
import { createClient } from "@supabase/supabase-js";

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const SB_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:54321";
const SB_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const results = [];
const step = async (name, fn) => {
  try { await fn(); results.push([name, true]); console.log("  ✓", name); }
  catch (e) {
    results.push([name, false]); console.log("  ✗", name, "—", String(e.message ?? e).split("\n")[0]);
    await p?.screenshot({ path: `e2e/falha-${results.length}.png` }).catch(() => {});
  }
};
const expect = (cond, msg) => { if (!cond) throw new Error(msg); };
const text = async (sel) => (await p.textContent(sel)).replace(/\u00a0/g, " "); // Intl usa espaço não separável em "R$ 1,00"

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1360, height: 900 } });
const p = await ctx.newPage();
const errors = [];
p.on("pageerror", (e) => errors.push(`${e.message.slice(0, 60)} @ ${p.url().replace(/[0-9a-f-]{36}/g, ":id")}`));
const email = `e2e${Date.now()}@teste.dev`, password = "senha12345";
const dialog = "dialog[open]";
const openSheet = async (name) => { await p.getByRole("button", { name }).first().click(); await p.waitForSelector(dialog); };
let wsP, wsB;

console.log("Fluxo pessoal");
await step("cadastro e onboarding pessoal", async () => {
  await p.goto(BASE + "/cadastro");
  await p.fill("input[name=name]", "Teste E2E"); await p.fill("input[name=email]", email); await p.fill("input[name=password]", password);
  await p.check("input[name=terms]"); await p.click("button[type=submit]");
  await p.waitForURL(/onboarding/, { timeout: 30000 });
  await p.getByRole("button", { name: /^Finanças pessoais/ }).click();
  await p.getByRole("button", { name: "Continuar" }).click();
  await p.getByRole("button", { name: "Continuar" }).click();
  await p.fill("input[name=account_name]", "Banco"); await p.fill("input[name=account_balance]", "1.000,00");
  await p.click("summary");
  await p.fill("input[name=card_name]", "Visa"); await p.fill("input[name=card_limit]", "5000"); await p.fill("input[name=card_closing]", "5"); await p.fill("input[name=card_due]", "12");
  await p.getByRole("button", { name: "Começar a usar" }).click();
  await p.waitForURL(/\/w\/[0-9a-f-]{36}$/, { timeout: 30000 });
  wsP = p.url();
});
await step("explicações dos indicadores: uma por vez, inteiras, no celular", async () => {
  const m = await ctx.newPage();
  await m.setViewportSize({ width: 375, height: 740 });
  await m.goto(wsP, { waitUntil: "networkidle" });
  const qs = m.getByRole("button", { name: "O que é este indicador?" });
  expect((await qs.count()) >= 3, "deveria haver explicações no painel");
  await qs.nth(0).click(); await m.waitForSelector("[data-testid=help-pop]");
  await qs.nth(2).click(); await m.waitForTimeout(200);
  expect((await m.locator("[data-testid=help-pop]").count()) === 1, "abrir outra explicação deveria fechar a anterior");
  const b = await m.locator("[data-testid=help-pop]").boundingBox();
  expect(b && b.x >= 0 && b.y >= 0 && b.x + b.width <= 375 && b.y + b.height <= 740, "explicação deveria caber inteira na tela: " + JSON.stringify(b));
  await m.mouse.click(10, 300); await m.waitForTimeout(200);
  expect((await m.locator("[data-testid=help-pop]").count()) === 0, "tocar fora deveria fechar");
  await m.close();
});
await step("primeiros passos guiam o novo usuário", async () => {
  await p.waitForSelector("text=Vamos preparar sua Innovai");
  const body = await text("main");
  expect(body.includes("Registre seu primeiro lançamento"), "guia deveria pedir o primeiro lançamento");
  expect(!body.includes("Sem orçamento neste mês"), "usuário novo não deveria ver quadros vazios de orçamento/metas");
  await p.goto(wsP + "/movimentacoes", { waitUntil: "networkidle" });
  await p.waitForSelector("text=Você ainda não possui movimentações");
  expect(await p.$("button:has-text('Adicionar movimentação')"), "estado vazio sem ação");
  expect(!(await p.$("text=Exportar (Excel/CSV)")), "exportar não deveria aparecer sem dados");
  await p.goto(wsP, { waitUntil: "networkidle" });
});
await step("lançamento por texto (interpretação + confirmação)", async () => {
  await openSheet("Novo lançamento");
  await p.fill(`${dialog} input[placeholder^="Ex.: gastei"]`, "Gastei 85 reais abastecendo minha moto hoje");
  await p.click(`${dialog} button[aria-label=Interpretar]`);
  await p.waitForSelector(`${dialog} >> text=confira antes de salvar`);
  expect((await p.inputValue(`${dialog} input[name=amount]`)) === "85,00", "valor interpretado incorreto");
  await p.click(`${dialog} button:has-text("Salvar lançamento")`);
  await p.waitForSelector(`${dialog} >> text=Lançamento registrado`);
  await p.keyboard.press("Escape");
});
await step("compra parcelada no cartão gera 3 parcelas", async () => {
  await openSheet("Novo lançamento");
  await p.fill(`${dialog} input[name=amount]`, "300"); await p.fill(`${dialog} input[name=description]`, "Fone");
  await p.selectOption(`${dialog} label:has-text("Pago com") select`, { label: "Visa" });
  await p.click(`${dialog} >> text=+ Parcelas`); await p.selectOption(`${dialog} select[name=installments]`, "3");
  await p.click(`${dialog} button:has-text("Salvar lançamento")`);
  await p.waitForSelector(`${dialog} >> text=3 lançamentos registrados`);
  await p.keyboard.press("Escape");
});
await step("estorno parcial no cartão vira crédito na fatura", async () => {
  await p.goto(wsP + "/movimentacoes?tipo=expense&cartao=");
  await p.getByText("Fone (1/3)", { exact: true }).first().click(); await p.waitForSelector(dialog);
  await p.click(`${dialog} button.chip:has-text("Estornar")`);
  await p.fill(`${dialog} input[name=amount]`, "40");
  await p.click(`${dialog} button:has-text("Registrar estorno")`);
  await p.waitForSelector(`${dialog} >> text=crédito na fatura`, { timeout: 15000 });
});
await step("estorno acima do valor é recusado pelo servidor", async () => {
  await p.goto(wsP + "/movimentacoes");
  await p.getByText("Fone (1/3)", { exact: true }).first().click(); await p.waitForSelector(dialog);
  await p.click(`${dialog} button.chip:has-text("Estornar")`);
  await p.fill(`${dialog} input[name=amount]`, "100");
  await p.click(`${dialog} button:has-text("Registrar estorno")`);
  await p.waitForSelector(`${dialog} >> text=não pode ultrapassar`, { timeout: 15000 });
  await p.keyboard.press("Escape");
});
await step("saldos e fatura refletem o estorno (dashboard e cartões)", async () => {
  await p.goto(wsP + "/cartoes"); await p.waitForSelector("text=Comprometido"); // aguarda o conteúdo (a página é transmitida após o esqueleto)
  const body = await text("main");
  expect(body.includes("R$ 60,00"), "fatura deveria ser R$ 60,00 (100 − 40)");
  expect(body.includes("R$ 260,00"), "limite comprometido deveria ser R$ 260,00 (300 − 40)");
  await p.goto(wsP); await p.waitForSelector("text=Saldo disponível estimado");
  expect((await text("main")).includes("R$ 915,00"), "saldo deveria ser R$ 915,00 (1000 − 85)");
});

console.log("Nota fiscal por documento");
// PNG mínimo válido (1x1). Com o mock da IA, a leitura devolve uma nota de supermercado; sem IA, testa o caminho manual.
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
await step("foto da nota vira lançamento revisado, com documento anexado", async () => {
  await p.goto(wsP + "/movimentacoes");
  await p.getByRole("button", { name: "Adicionar com documento" }).first().click(); await p.waitForSelector(dialog);
  await p.setInputFiles(`${dialog} input[type=file][multiple]`, { name: "nota.png", mimeType: "image/png", buffer: PNG });
  await p.waitForSelector(`${dialog} >> text=Descartar documento`, { timeout: 30000 });
  const lida = await p.$(`${dialog} >> text=Supermercado XYZ`);
  if (lida) {
    expect((await p.inputValue(`${dialog} input[name=amount]`)) === "187,42", "valor da nota não preenchido");
    expect((await p.inputValue(`${dialog} input[name=description]`)) === "Supermercado XYZ", "estabelecimento não preenchido");
    expect(await p.$(`${dialog} input[name=date].ring-2`), "data incerta deveria estar destacada");
  } else {
    await p.fill(`${dialog} input[name=amount]`, "187,42"); await p.fill(`${dialog} input[name=description]`, "Supermercado XYZ");
  }
  await p.click(`${dialog} button:has-text("Confirmar lançamento")`);
  await p.waitForSelector(`${dialog} >> text=documento anexado`, { timeout: 15000 });
  await p.keyboard.press("Escape");
  await p.goto(wsP + "/movimentacoes"); await p.getByText("Supermercado XYZ", { exact: true }).first().click(); await p.waitForSelector(dialog);
  expect(await p.$(`${dialog} a[href^="/api/documentos/"]`), "documento não ficou anexado ao lançamento");
  expect((await text(dialog)).includes("Arroz") || !lida, "itens da nota não foram para as observações");
  await p.keyboard.press("Escape");
});
await step("mesma nota enviada de novo é avisada e pode ser descartada", async () => {
  await p.goto(wsP + "/movimentacoes");
  await p.getByRole("button", { name: "Adicionar com documento" }).first().click(); await p.waitForSelector(dialog);
  await p.setInputFiles(`${dialog} input[type=file][multiple]`, { name: "nota.png", mimeType: "image/png", buffer: PNG });
  await p.waitForSelector(`${dialog} >> text=Possível duplicidade`, { timeout: 30000 });
  expect((await text(dialog)).includes("Este mesmo arquivo já foi enviado"), "duplicata do arquivo não detectada");
  await p.click(`${dialog} button:has-text("Descartar documento")`);
  await p.waitForSelector(`${dialog} >> text=Foto da nota`);
  await p.keyboard.press("Escape");
});

console.log("Innovai Intelligence");
const mark = (m) => Buffer.concat([PNG, Buffer.from(`MOCK:${m}:${Date.now()}${Math.random()}`)]);
const sbUser = createClient(SB_URL, SB_KEY, { auth: { persistSession: false } });
let signed = false;
const countTx = async () => {
  if (!signed) { await sbUser.auth.signInWithPassword({ email, password }); signed = true; }
  const { count } = await sbUser.from("transactions").select("id", { count: "exact", head: true }).eq("workspace_id", wsP.split("/w/")[1]);
  return count ?? 0;
};
p.on("dialog", (d) => d.accept());
const capture = async (buffer, name = "doc.png") => {
  await p.goto(wsP + "/inteligencia", { waitUntil: "networkidle" });
  await p.setInputFiles("[data-testid=capture-file]", { name, mimeType: "image/png", buffer });
  await p.waitForURL(/\/inteligencia\/caixa\/[0-9a-f-]{36}$/, { timeout: 30000 });
  await p.waitForSelector("main >> text=Original");
};
const ai = !!process.env.E2E_AI;
const reviewUrls = [];
await step("documento abandonado fica na caixa de entrada e é confirmado depois (boleto → conta a pagar)", async () => {
  const before = await countTx();
  await p.goto(wsP + "/movimentacoes");
  await p.getByRole("button", { name: "Adicionar com documento" }).first().click(); await p.waitForSelector(dialog);
  await p.setInputFiles(`${dialog} input[type=file][multiple]`, { name: "boleto.png", mimeType: "image/png", buffer: mark("BOLETO") });
  await p.waitForSelector(`${dialog} >> text=Descartar documento`, { timeout: 30000 });
  await p.keyboard.press("Escape"); // usuário desiste sem salvar nem descartar
  expect((await countTx()) === before, "lançamento criado sem confirmação");
  await p.goto(wsP + "/inteligencia/caixa"); await p.waitForSelector("[data-testid=inbox-row]");
  const row = p.locator("[data-testid=inbox-row]").first();
  expect((await row.textContent()).includes("Pronto para revisão"), "documento abandonado não ficou para revisão");
  await row.click(); await p.waitForSelector("main >> text=Original");
  if (ai) {
    expect((await text("main")).includes("Conta a pagar"), "boleto deveria ser conta a pagar");
    expect(await p.$("button.bg-surface-3:has-text('A pagar')"), "boleto deveria vir como pendente");
    // leitura completa: resumo com "Lançar" direto (sem abrir o formulário)
    const quick = await text("[data-testid=quick-launch]");
    expect(quick.includes("R$ 210,55") && quick.includes("A pagar"), "resumo do lançamento rápido incompleto: " + quick);
    await p.getByRole("button", { name: "Lançar", exact: true }).click();
  } else { // sem IA: o usuário preenche à mão (o documento continua anexado)
    await p.fill("input[name=amount]", "210,55"); await p.fill("input[name=description]", "Energia Elétrica SA");
    await p.click("button:has-text('A pagar')");
    await p.click("button:has-text('Confirmar lançamento')");
  }
  await p.waitForSelector("text=Confirmado em", { timeout: 15000 });
  expect((await countTx()) === before + 1, "confirmação deveria criar 1 lançamento");
  await p.goto(wsP + "/inteligencia/caixa?status=confirmados");
  expect((await text("main")).includes("Energia Elétrica SA"), "item confirmado não aparece em Confirmados");
});
await step("categoria corrigida vira regra só com confirmação e vale na próxima nota", async () => {
  if (!ai) return;
  await capture(mark("POSTO"));
  expect(await p.$("[data-testid=category-reason]"), "sem motivo da sugestão");
  await p.click("button:has-text('Ajustar informações')");
  await p.selectOption("label:has-text('Categoria') select", { label: "Combustível" });
  await p.click("button:has-text('Confirmar lançamento')");
  await p.waitForSelector("text=Confirmado em", { timeout: 15000 });
  await p.waitForSelector("[data-testid=rule-offer]", { timeout: 15000 });
  expect((await text("[data-testid=rule-offer]")).includes("Combustível"), "oferta de regra sem a categoria escolhida");
  await p.click("button:has-text('Manter preferência')");
  await p.waitForSelector("text=Preferência salva");
  const before = await countTx();
  await capture(mark("POSTO"));
  const sel = await p.$eval("label:has-text('Categoria') select", (e) => e.options[e.selectedIndex].text);
  expect(sel === "Combustível", "regra não aplicada (veio " + sel + ")");
  expect((await text("[data-testid=category-reason]")).includes("Sua regra"), "motivo deveria citar a regra");
  // mesma compra (mesmo valor e data): avisa e permite só anexar ao lançamento existente
  await p.waitForSelector("text=Encontramos uma movimentação parecida");
  await p.click("button:has-text('É este: só anexar')");
  await p.waitForSelector("text=Nada novo foi lançado");
  expect((await countTx()) === before, "anexar a existente não pode criar lançamento");
});
await step("minhas regras: pausar, excluir e histórico", async () => {
  if (!ai) return;
  await p.goto(wsP + "/inteligencia/regras"); await p.waitForSelector("[data-testid=rule-row]");
  expect((await text("[data-testid=rule-row]")).includes("Combustível"), "regra não listada");
  await p.click("[data-testid=rule-row] button:has-text('Pausar')"); await p.waitForSelector("[data-testid=rule-row] >> text=pausada");
  await p.click("[data-testid=rule-row] button:has-text('Excluir')"); await p.waitForSelector("text=Nenhuma regra ainda");
  await p.goto(wsP + "/historico?tipo=category_rules"); await p.waitForSelector("text=Histórico de alterações");
  const h = await text("main");
  expect(h.includes("Criou regra inteligente") && h.includes("Excluiu regra inteligente"), "histórico das regras incompleto");
});
await step("comprovante Pix enviado pelo titular é despesa; descartar não cria nada", async () => {
  if (!ai) return;
  const before = await countTx();
  await capture(mark("PIX"));
  const body = await text("main");
  expect(body.includes("Despesa") && body.includes("Teste E2E → Oficina do Zé"), "Pix mal classificado");
  expect((await p.inputValue("input[name=amount]")) === "350,00", "valor do Pix");
  await p.click("button:has-text('Descartar')");
  await p.waitForURL(/\/inteligencia\/caixa$/);
  await p.goto(wsP + "/inteligencia/caixa?status=descartados");
  expect((await text("main")).includes("Oficina do Zé"), "item descartado não listado");
  expect((await countTx()) === before, "descartar não pode criar lançamento");
});
await step("falha da IA deixa o item com erro e permite ler de novo", async () => {
  if (!ai) return;
  await capture(mark("FALHA"));
  await p.waitForSelector("text=Ler novamente");
  expect((await text("main")).includes("Erro no processamento"), "status de erro ausente");
  await p.click("button:has-text('Descartar')"); await p.waitForURL(/\/inteligencia\/caixa$/);
});
await step("arquivo inválido é recusado", async () => {
  await p.goto(wsP + "/inteligencia", { waitUntil: "networkidle" });
  await p.setInputFiles("[data-testid=capture-file]", { name: "virus.png", mimeType: "image/png", buffer: Buffer.from("isto não é imagem") });
  await p.waitForSelector("text=não é uma imagem ou PDF válido", { timeout: 15000 });
});
await step("lançamento por texto: cartão citado, revisão e confirmação", async () => {
  const before = await countTx();
  await p.goto(wsP + "/inteligencia");
  await p.click("button:has-text('Escrever')");
  await p.fill("input[aria-label='Mensagem do lançamento']", "Hoje gastei 42 reais na padaria no cartão Visa");
  await p.click("button[aria-label=Enviar]");
  await p.waitForURL(/\/inteligencia\/caixa\/[0-9a-f-]{36}$/, { timeout: 30000 });
  reviewUrls.push(p.url());
  await p.waitForSelector("[data-testid=quick-launch]");
  await p.click("button:has-text('Ajustar informações')");
  await p.waitForSelector("input[name=amount]");
  expect((await p.inputValue("input[name=amount]")) === "42,00", "valor do texto");
  expect((await p.inputValue("input[name=description]")) === "Padaria", "descrição limpa: " + (await p.inputValue("input[name=description]")));
  const src = await p.$eval("label:has-text('Pago com') select", (e) => e.options[e.selectedIndex].text);
  expect(src === "Visa", "cartão citado não selecionado: " + src);
  expect((await text("main")).includes("“Hoje gastei 42 reais na padaria no cartão Visa”"), "original não preservado");
  expect((await countTx()) === before, "texto não pode lançar antes da confirmação");
  await p.click("button:has-text('Confirmar lançamento')");
  await p.waitForSelector("text=Confirmado em", { timeout: 15000 });
  expect((await countTx()) === before + 1, "confirmação do texto");
});
const today = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10).replace(/-/g, "");
const OFX = `OFXHEADER:100\nDATA:OFXSGML\n<OFX><BANKMSGSRSV1><STMTTRNRS><STMTRS><BANKTRANLIST>
<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>${today}<TRNAMT>-85.00<FITID>E2E-1<MEMO>POSTO ABASTECIMENTO</STMTTRN>
<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>${today}<TRNAMT>-15.90<FITID>E2E-2<MEMO>PADARIA REAL</STMTTRN>
<STMTTRN><TRNTYPE>XFER<DTPOSTED>${today}<TRNAMT>-100.00<FITID>E2E-3<MEMO>TRANSF POUPANCA</STMTTRN>
<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>${today}<TRNAMT>-210.55<FITID>E2E-4<MEMO>PAGTO ENERGIA</STMTTRN>
</BANKTRANLIST></STMTRS></STMTTRNRS></BANKMSGSRSV1></OFX>`;
const importStatement = async (name, content) => {
  await p.goto(wsP + "/inteligencia", { waitUntil: "networkidle" });
  await p.click("button:has-text('Importar extrato')"); await p.waitForSelector(dialog);
  await p.setInputFiles(`${dialog} input[name=file]`, { name, mimeType: "text/plain", buffer: Buffer.from(content) });
  await p.click(`${dialog} button:has-text("Ler e conciliar")`);
};
await step("extrato OFX: existente, nova, conta em aberto e transferência; nada entra sem confirmar", async () => {
  const before = await countTx();
  await importStatement("extrato.ofx", OFX);
  await p.waitForURL(/\/inteligencia\/caixa\/[0-9a-f-]{36}$/, { timeout: 30000 });
  reviewUrls.push(p.url());
  await p.waitForSelector("[data-testid=statement-line]");
  const body = await text("main");
  for (const k of ["Já existe", "Nova", "Conta em aberto", "não é receita nem despesa"]) expect(body.includes(k), `conciliação sem “${k}”`);
  expect((await countTx()) === before, "extrato não pode importar antes da confirmação");
  await p.click("button:has-text('Confirmar importação')");
  await p.waitForSelector("text=Extrato conciliado", { timeout: 20000 });
  await p.waitForSelector("text=2 lançamento(s) criados ou baixados", { timeout: 20000 }); // 1 nova + 1 baixa
  expect((await countTx()) === before + 1, "deveria criar só a linha nova");
});
await step("reenviar o mesmo extrato não duplica nada", async () => {
  const before = await countTx();
  await importStatement("extrato.ofx", OFX);
  await p.waitForURL(/\/inteligencia\/caixa\/[0-9a-f-]{36}$/, { timeout: 30000 });
  await p.waitForSelector("[data-testid=statement-line]");
  expect((await p.locator("[data-testid=statement-line]:has-text('Já importada')").count()) === 3, "linhas já importadas não reconhecidas");
  await p.click("button:has-text('Confirmar importação')");
  await p.waitForSelector("text=0 lançamento(s) criados ou baixados", { timeout: 20000 });
  expect((await countTx()) === before, "reimportação duplicou lançamentos");
});
await step("extrato CSV é lido; PDF e arquivo inválido são recusados com orientação", async () => {
  await importStatement("extrato.csv", "Data;Descrição;Valor\n01/11/2026;Farmácia Popular;-32,40\n02/11/2026;Reembolso;50,00\n");
  await p.waitForURL(/\/inteligencia\/caixa\/[0-9a-f-]{36}$/, { timeout: 30000 });
  expect((await p.locator("[data-testid=statement-line]").count()) === 2, "CSV não lido");
  await p.click("button:has-text('Descartar')"); await p.waitForURL(/\/inteligencia\/caixa$/);
  await importStatement("extrato.pdf", "%PDF-1.4 teste");
  await p.waitForSelector(`${dialog} >> text=Extrato em PDF ainda não é importado`, { timeout: 15000 });
  await p.keyboard.press("Escape");
  await importStatement("x.txt", "olá mundo");
  await p.waitForSelector(`${dialog} >> text=Formato não reconhecido`, { timeout: 15000 });
  await p.keyboard.press("Escape");
});

console.log("Histórico financeiro");
await step("edição aparece no histórico com antes → depois e autor", async () => {
  await p.goto(wsP + "/movimentacoes");
  await p.getByText("Fone (1/3)", { exact: true }).first().click(); await p.waitForSelector(dialog);
  await p.click(`${dialog} button.chip:has-text("Editar")`);
  await p.fill(`${dialog} textarea[name=notes]`, "nota e2e");
  await p.click(`${dialog} button:has-text("Salvar alterações")`);
  await p.waitForTimeout(1500);
  if (!(await p.$(dialog))) { await p.getByText("Fone (1/3)", { exact: true }).first().click(); await p.waitForSelector(dialog); }
  await p.click(`${dialog} button.chip:has-text("Histórico")`);
  await p.waitForSelector(`${dialog} >> text=Alterou lançamento`, { timeout: 15000 });
  const h = await text(dialog);
  expect(h.includes("nota e2e") && h.includes("Observações") && h.includes("por Você"), "histórico sem campo/valor/autor");
  expect(h.includes("Criou lançamento"), "histórico sem a criação");
  await p.keyboard.press("Escape");
});
await step("página de histórico lista edições e estornos", async () => {
  await p.goto(wsP + "/historico"); await p.waitForSelector("text=Histórico de alterações");
  const body = await text("main");
  expect(body.includes("Registrou estorno") && body.includes("Alterou lançamento"), "histórico do ambiente incompleto");
});
await step("saúde do app inclui o banco", async () => {
  const r = await fetch(BASE + "/api/health"); const j = await r.json();
  expect(r.status === 200 && j.auth === "ok" && j.banco === "ok", "health: " + JSON.stringify(j));
  const c = await fetch(BASE + "/api/client-error", { method: "POST", body: JSON.stringify({ name: "Teste", path: "/x" }) });
  expect(c.status === 204, "registro de erro do cliente deveria aceitar");
});

await step("parcelado informando o valor de cada parcela (24x de R$ 29,90)", async () => {
  await openSheet("Novo lançamento");
  await p.fill(`${dialog} input[name=amount]`, "29,90"); await p.fill(`${dialog} input[name=description]`, "Assinatura anual");
  await p.selectOption(`${dialog} label:has-text("Pago com") select`, { label: "Visa" });
  await p.click(`${dialog} >> text=+ Parcelas`); await p.selectOption(`${dialog} select[name=installments]`, "24");
  expect((await text(`${dialog} [data-testid=installment-preview]`)).includes("total R$ 29,90"), "padrão deveria ser o total");
  await p.click(`${dialog} button:has-text("O valor de cada parcela")`);
  const prev = await text(`${dialog} [data-testid=installment-preview]`);
  expect(prev.includes("24x de R$ 29,90") && prev.includes("total R$ 717,60"), "prévia errada: " + prev);
  await p.click(`${dialog} button:has-text("Salvar lançamento")`);
  await p.waitForSelector(`${dialog} >> text=24 lançamentos registrados`);
  await p.keyboard.press("Escape");
  await p.goto(wsP + "/movimentacoes?q=" + encodeURIComponent("Assinatura anual"));
  await p.waitForSelector("text=Assinatura anual (1/24)");
  const body = await text("main");
  expect(body.includes("29,90") && !body.includes("1,24"), "parcelas deveriam ser de R$ 29,90");
});

await step("mudar a fatura de uma compra no cartão (e das próximas parcelas)", async () => {
  await p.goto(wsP + "/movimentacoes?q=" + encodeURIComponent("Assinatura anual"));
  await p.getByText("Assinatura anual (1/24)", { exact: true }).first().click(); await p.waitForSelector(dialog);
  await p.click(`${dialog} button.chip:has-text("Editar")`);
  const sel = `${dialog} [data-testid=invoice-month]`;
  const cur = await p.inputValue(sel);
  const next = await p.$eval(sel, (e) => e.options[e.selectedIndex + 1].value);
  await p.selectOption(sel, next);
  await p.click(`${dialog} button:has-text("Salvar alterações")`);
  await p.waitForSelector(`${dialog} >> text=Fatura alterada`, { timeout: 15000 });
  expect((await text(dialog)).includes("e mais 23 parcelas"), "próximas parcelas não foram movidas");
  await p.keyboard.press("Escape");
  const { data } = await sbUser.from("transactions").select("invoice_month, installment_number").eq("workspace_id", wsP.split("/w/")[1]).like("description", "Assinatura anual%").order("installment_number");
  expect(data[0].invoice_month === next && data[0].invoice_month !== cur, "fatura da 1ª parcela não mudou");
  expect(new Set(data.map((t) => t.invoice_month)).size === 24, "parcelas deveriam continuar em meses diferentes");
});

await step("compra fora do limite e ajuste manual do limite do cartão", async () => {
  await p.goto(wsP + "/cartoes", { waitUntil: "networkidle" }); await p.waitForSelector("[data-testid=limit-adjust]");
  const disp = async () => (await text("main")).match(/Disponível\s*R\$\s*([\d.]+,\d{2})/)?.[1];
  const before = await disp();
  await p.goto(wsP + "/movimentacoes?q=" + encodeURIComponent("Assinatura anual"));
  await p.getByText("Assinatura anual (1/24)", { exact: true }).first().click(); await p.waitForSelector(dialog);
  await p.click(`${dialog} button.chip:has-text("Editar")`);
  await p.check(`${dialog} [data-testid=outside-limit]`);
  await p.click(`${dialog} button:has-text("Salvar alterações")`);
  const wsId = wsP.split("/w/")[1];
  for (let i = 0; i < 30; i++) {
    const { data } = await sbUser.from("transactions").select("tags").eq("workspace_id", wsId).like("description", "Assinatura anual%");
    if (data?.length === 24 && data.every((t) => t.tags.includes("fora-do-limite"))) break;
    await p.waitForTimeout(500);
  }
  if (await p.$(dialog)) await p.keyboard.press("Escape");
  await p.goto(wsP + "/cartoes", { waitUntil: "networkidle" }); await p.waitForSelector("[data-testid=limit-adjust]");
  expect((await text("[data-testid=limit-adjust]")).includes("Fora do limite: R$ 717,60"), "compra fora do limite não reconhecida (todas as 24 parcelas)");
  expect(await p.$("[data-testid=card-months]"), "tabela de compromisso por mês ausente");
  expect((await disp()) !== before, "disponível deveria aumentar");
  await openSheet("Ajustar limite");
  await p.fill(`${dialog} input[name=available]`, "1.234,56");
  await p.click(`${dialog} button:has-text("Ajustar limite")`);
  await p.waitForSelector("[data-testid=limit-adjust] >> text=Ajuste manual", { timeout: 20000 });
  await p.goto(wsP + "/cartoes", { waitUntil: "networkidle" }); await p.waitForSelector("[data-testid=limit-adjust]");
  expect((await disp()) === "1.234,56", "disponível deveria ficar igual ao do banco: " + (await disp()));
  await openSheet("Ajustar limite");
  await p.click(`${dialog} button:has-text("Remover ajuste manual")`);
  await p.waitForFunction(() => !document.querySelector("[data-testid=limit-adjust]")?.textContent?.includes("Ajuste manual"), null, { timeout: 20000 });
});

await step("fatura tem o nome do mês do vencimento (fecha 28, vence 10)", async () => {
  await p.goto(wsP + "/cartoes", { waitUntil: "networkidle" });
  const { data: before } = await sbUser.from("transactions").select("id, invoice_month").eq("workspace_id", wsP.split("/w/")[1]).not("invoice_month", "is", null).order("id");
  await openSheet("Editar Visa");
  await p.fill(`${dialog} input[name=closing_day]`, "28"); await p.fill(`${dialog} input[name=due_day]`, "10");
  await p.click(`${dialog} button:has-text("Salvar")`);
  await p.waitForSelector("text=fecha dia 28, vence dia 10", { timeout: 15000 });
  const { data: after } = await sbUser.from("transactions").select("id, invoice_month").eq("workspace_id", wsP.split("/w/")[1]).not("invoice_month", "is", null).order("id");
  const shifted = after.every((t, i) => { const b = before[i].invoice_month; const d = new Date(b + "T12:00:00Z"); d.setUTCMonth(d.getUTCMonth() + 1); return t.invoice_month === d.toISOString().slice(0, 10); });
  expect(shifted && after.length === before.length, "faturas existentes deveriam avançar um mês");
  await p.goto(wsP + "/cartoes", { waitUntil: "networkidle" });
  const head = await text("main");
  const m = head.match(/Fatura (\w+) de (\d{4})[\s\S]*?vence (\d{2})\/(\d{2})\/(\d{4})/i);
  const MES = ["janeiro","fevereiro","março","abril","maio","junho","julho","agosto","setembro","outubro","novembro","dezembro"];
  expect(m && m[3] === "10" && MES[Number(m[4]) - 1] === m[1].toLowerCase() && m[2] === m[5], "fatura deveria vencer no próprio mês: " + (m?.[0] ?? "?").replace(/\s+/g, " ").slice(0, 80));
});

await step("lançamento manual sugere categoria pelo histórico e completa a descrição", async () => {
  await p.goto(wsP + "/movimentacoes", { waitUntil: "networkidle" });
  const { data } = await sbUser.from("transactions").select("description, category_id").eq("workspace_id", wsP.split("/w/")[1]).not("category_id", "is", null).eq("type", "expense").limit(1);
  const ref = data?.[0];
  expect(ref, "sem lançamento com categoria para usar de referência");
  await openSheet("Novo");
  await p.fill(`${dialog} input[name=description]`, ref.description.replace(/\s*\(\d+\/\d+\)$/, ""));
  await p.press(`${dialog} input[name=description]`, "Tab");
  await p.waitForSelector(`${dialog} [data-testid=history-hint]`, { timeout: 15000 });
  const sel = await p.$eval(`${dialog} label:has-text('Categoria') select`, (e) => e.value);
  expect(sel === ref.category_id, "categoria do histórico não foi sugerida");
  expect(await p.$(`${dialog} datalist option`), "sem autocompletar de descrições recentes");
  await p.keyboard.press("Escape");
});
await step("assistente responde por cálculo: gasto do mês, cartões e vencimentos", async () => {
  await p.goto(wsP + "/inteligencia/insights?aba=assistente", { waitUntil: "networkidle" });
  const input = "input[placeholder^='Pergunte'], input[placeholder^='Ex.:']";
  for (const [q, expectText] of [["Quanto gastei este mês?", "Despesas em"], ["Quanto tenho comprometido nos cartões?", "Total comprometido nos cartões"], ["Quais contas vencem esta semana?", "próximos 7 dias"]]) {
    await p.fill(input, q); await p.press(input, "Enter");
    await p.waitForSelector(`text=${expectText}`, { timeout: 20000 });
  }
});

console.log("Fluxo empresarial");
await step("onboarding empresa + vendas do dia + conta parcial + fechamento", async () => {
  await p.goto(BASE + "/onboarding?tipo=empresa");
  await p.fill("input[name=name]", "Loja E2E"); await p.selectOption("select[name=segment]", "store");
  await p.getByRole("button", { name: "Continuar" }).click(); await p.getByRole("button", { name: "Continuar" }).click();
  await p.fill("input[name=account_name]", "Conta PJ"); await p.fill("input[name=account_balance]", "5000");
  await p.getByRole("button", { name: "Começar a usar" }).click();
  await p.waitForURL(/\/w\/[0-9a-f-]{36}$/); wsB = p.url();
  await p.waitForSelector("text=Vamos preparar sua Innovai");
  await p.click("button[aria-label='Ocultar guia']");
  await p.waitForFunction(() => !document.body.innerText.includes("Vamos preparar sua Innovai"), null, { timeout: 15000 });
  await p.goto(wsB + "/caixa"); await openSheet("Registrar vendas do dia");
  await p.fill(`${dialog} input[name=m_cash]`, "300"); await p.fill(`${dialog} input[name=m_credit]`, "200");
  await p.click(`${dialog} button:has-text("Registrar faturamento")`);
  await p.waitForSelector(`${dialog} >> text=Faturamento do dia registrado`); await p.keyboard.press("Escape");
  await p.goto(wsB + "/caixa"); await openSheet("Fechar caixa do dia");
  await p.fill(`${dialog} input[name=counted_amount]`, "300");
  await p.click(`${dialog} button:has-text("Fechar caixa")`);
  await p.waitForSelector("text=Caixa fechado", { timeout: 15000 });
});

console.log("Segurança (API real, outro usuário)");
await step("outro usuário não acessa dados de nenhum ambiente alheio", async () => {
  const wsId = wsP.split("/w/")[1];
  const sb = createClient(SB_URL, SB_KEY, { auth: { persistSession: false } });
  await sb.auth.signUp({ email: `intruso${Date.now()}@teste.dev`, password });
  const reads = await Promise.all(["transactions", "financial_accounts", "credit_cards", "attachments", "cash_closings", "inbox_items", "category_rules"].map((t) => sb.from(t).select("id").eq("workspace_id", wsId)));
  expect(reads.every((r) => (r.data ?? []).length === 0), "leitura indevida");
  const ins = await sb.from("transactions").insert({ workspace_id: wsId, type: "income", amount: 1, description: "x", date: "2026-01-01", competence_date: "2026-01-01", paid_at: "2026-01-01" });
  expect(ins.error, "inserção indevida");
  const up = await sb.storage.from("documents").upload(`${wsId}/x.pdf`, new Blob(["%PDF-1.4"], { type: "application/pdf" }));
  expect(up.error, "upload indevido");
});

await step("menu do celular fecha ao escolher uma página", async () => {
  const m = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, storageState: await ctx.storageState() });
  const mp = await m.newPage();
  await mp.goto(wsP, { waitUntil: "networkidle" });
  await mp.click("button[aria-label='Abrir menu']"); await mp.waitForSelector("dialog[open] >> text=Cartões");
  await mp.click("dialog[open] a:has-text('Cartões')");
  await mp.waitForURL(/\/cartoes/, { timeout: 15000 });
  await mp.waitForFunction(() => !document.querySelector("dialog[open]"), null, { timeout: 5000 });
  await m.close();
});

console.log("Responsividade (320–430px)");
await step("sem rolagem horizontal e sem valores cortados", async () => {
  const m = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, storageState: await ctx.storageState() });
  const mp = await m.newPage();
  const paths = ["", "/movimentacoes", "/planejamento", "/metas", "/inteligencia", "/inteligencia/caixa", "/inteligencia/caixa?status=todos", "/inteligencia/insights", "/inteligencia/regras", "/cartoes", "/relatorios", "/configuracoes", "/historico"];
  const bad = [];
  for (const w of [320, 360, 375, 390, 414, 430]) {
    await mp.setViewportSize({ width: w, height: 800 });
    for (const base of [wsP, wsB]) for (const path of paths) {
      await mp.goto(base + path, { waitUntil: "networkidle" });
      const r = await mp.evaluate(() => ({
        over: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        cut: [...document.querySelectorAll(".num")].filter((e) => e.offsetParent && e.scrollWidth > e.clientWidth + 1).length,
      }));
      if (r.over || r.cut) bad.push(`${w}px ${path || "/"}`);
    }
    for (const u of reviewUrls) {
      await mp.goto(u, { waitUntil: "networkidle" });
      const over = await mp.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
      if (over) bad.push(`${w}px revisão ${u.slice(-8)}`);
    }
  }
  await m.close();
  expect(!bad.length, "problemas em: " + bad.join(", "));
});

await step("nenhum erro de JavaScript nas páginas", async () => expect(!errors.length, errors.slice(0, 3).join(" | ")));
await browser.close();
const failed = results.filter(([, ok]) => !ok).length;
console.log(`\n${results.length - failed}/${results.length} cenários passaram`);
process.exit(failed ? 1 : 0);
