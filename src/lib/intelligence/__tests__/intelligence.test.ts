import { describe, expect, it } from "vitest";
import { merchantKey, ruleMatches, ruleOffer, suggestCategory, type CategoryRule } from "../categorize";
import { parseAmount, parseCSV, parseDate, parseOFX, parseStatement, reconcile, decodeText, type LedgerTx } from "../statement";
import { detectMentions } from "../mentions";
import { cleanDescription } from "../clean";
import { parseEntryText } from "../../finance/parser";
import { generateInsights } from "../../finance/insights";
import { cardLimit, installmentAmounts, NO_LIMIT_TAG } from "../../finance/cards";
import type { Tx } from "../../finance/types";
import { classifyDocument, normalizeExtraction, sameOwner, type RawExtraction } from "../../fiscal";

const cats = [
  { id: "c-moto", name: "Despesas da moto", kind: "expense" },
  { id: "c-transp", name: "Transporte", kind: "expense" },
  { id: "c-merc", name: "Mercado", kind: "expense" },
  { id: "c-serv", name: "Serviços", kind: "income" },
];
const rule = (p: Partial<CategoryRule>): CategoryRule => ({ id: "r1", match_field: "merchant", pattern: "posto shell", tx_type: "expense", category_id: "c-moto", active: true, ...p });

describe("merchantKey", () => {
  it("normaliza acentos, números, sufixos societários e parcelas", () => {
    expect(merchantKey("POSTO SHELL 123 LTDA")).toBe("posto shell");
    expect(merchantKey("Pão de Açúcar - Loja 45")).toBe("pao acucar");
    expect(merchantKey("Fone (1/3)")).toBe("fone");
    expect(merchantKey(null)).toBe("");
  });
});

describe("suggestCategory: regra → histórico → IA", () => {
  const history = [
    { description: "Posto Shell", type: "expense", category_id: "c-transp", date: "2026-10-01", account_id: "a1" },
    { description: "POSTO SHELL LTDA", type: "expense", category_id: "c-transp", date: "2026-11-01", card_id: "k1" },
  ];
  it("regra do usuário vence o histórico", () => {
    const s = suggestCategory({ text: "Posto Shell 22", type: "expense", rules: [rule({})], history, categories: cats });
    expect(s.categoryId).toBe("c-moto"); expect(s.source).toBe("regra"); expect(s.reason).toMatch(/Sua regra/);
  });
  it("regra pausada, de outro tipo ou com categoria inexistente é ignorada", () => {
    for (const r of [rule({ active: false }), rule({ tx_type: "income" }), rule({ category_id: "outra" })]) {
      expect(suggestCategory({ text: "Posto Shell", type: "expense", rules: [r], history, categories: cats }).source).toBe("historico");
    }
  });
  it("histórico consistente dá confiança alta, explica o motivo e lembra o último cartão", () => {
    const s = suggestCategory({ text: "Posto Shell", type: "expense", rules: [], history, categories: cats });
    expect(s).toMatchObject({ categoryId: "c-transp", source: "historico", confidence: "high", historyCount: 2 });
    expect(s.reason).toMatch(/2 de 2/);
    expect(s.lastSource).toEqual({ accountId: null, cardId: "k1" });
  });
  it("sem regra nem histórico usa a IA, mas só com categoria do próprio ambiente", () => {
    expect(suggestCategory({ text: "Loja nova", type: "expense", rules: [], history, categories: cats, fallback: { categoryId: "c-merc", source: "ia" } }).source).toBe("ia");
    expect(suggestCategory({ text: "Loja nova", type: "expense", rules: [], history, categories: cats, fallback: { categoryId: "de-outro-ambiente", source: "ia" } }).categoryId).toBeNull();
  });
  it("CNPJ tem prioridade sobre o nome", () => {
    const rs = [rule({ id: "nome", pattern: "posto shell", category_id: "c-transp" }), rule({ id: "cnpj", match_field: "cnpj", pattern: "11222333000181", category_id: "c-moto" })];
    expect(suggestCategory({ text: "Posto Shell", cnpj: "11.222.333/0001-81", type: "expense", rules: rs, history: [], categories: cats }).ruleId).toBe("cnpj");
  });
  it("regra 'contém' casa por palavra", () => {
    expect(ruleMatches(rule({ match_field: "contains", pattern: "shell" }), { key: "posto shell centro", cnpj: "" })).toBe(true);
    expect(ruleMatches(rule({ match_field: "merchant", pattern: "shell" }), { key: "posto shell centro", cnpj: "" })).toBe(false);
  });
});

describe("ruleOffer: aprendizado só com validação do usuário", () => {
  const base = { text: "Posto Shell", cnpj: null, chosenCategoryId: "c-moto", suggestedCategoryId: "c-transp", suggestedSource: "ia" as const, historyCount: 0, lowConfidence: false, hasMatchingRule: false };
  it("oferece após correção", () => expect(ruleOffer(base)).toEqual({ field: "merchant", pattern: "posto shell", reason: "correcao" }));
  it("usa o CNPJ quando existe", () => expect(ruleOffer({ ...base, cnpj: "11.222.333/0001-81" })?.field).toBe("cnpj"));
  it("não oferece com leitura de baixa confiança, regra existente ou sem categoria", () => {
    expect(ruleOffer({ ...base, lowConfidence: true })).toBeNull();
    expect(ruleOffer({ ...base, hasMatchingRule: true })).toBeNull();
    expect(ruleOffer({ ...base, chosenCategoryId: null })).toBeNull();
  });
  it("oferece padrão repetido (histórico ≥ 2) e não oferece a primeira aceitação da IA", () => {
    expect(ruleOffer({ ...base, suggestedCategoryId: "c-moto", suggestedSource: "historico", historyCount: 3 })?.reason).toBe("padrao");
    expect(ruleOffer({ ...base, suggestedCategoryId: "c-moto", suggestedSource: "ia" })).toBeNull();
  });
});

describe("extratos", () => {
  it("lê valores e datas em formatos brasileiros", () => {
    expect(parseAmount("-1.234,56")).toBe(-123456);
    expect(parseAmount("R$ 85,00")).toBe(8500);
    expect(parseAmount("(85,00)")).toBe(-8500);
    expect(parseAmount("1,234.50")).toBe(123450);
    expect(parseAmount("abc")).toBeNull();
    expect(parseDate("05/11/2026")).toBe("2026-11-05");
    expect(parseDate("20261105120000[-3:BRT]")).toBe("2026-11-05");
    expect(parseDate("31/02/2026")).toBeNull();
  });
  const OFX = `OFXHEADER:100\nDATA:OFXSGML\n<OFX><BANKMSGSRSV1><STMTTRNRS><STMTRS><BANKTRANLIST>
<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20261103120000[-3:BRT]<TRNAMT>-85.00<FITID>A1<MEMO>COMPRA MERCADO BOM</STMTTRN>
<STMTTRN><TRNTYPE>CREDIT<DTPOSTED>20261105<TRNAMT>2500.00<FITID>A2<MEMO>PIX RECEBIDO CLIENTE</STMTTRN>
<STMTTRN><TRNTYPE>XFER<DTPOSTED>20261106<TRNAMT>-300.00<FITID>A3<MEMO>TRANSF POUPANCA</STMTTRN>
<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20261107<TRNAMT>-900.00<FITID>A4<MEMO>PAGAMENTO FATURA CARTAO</STMTTRN>
<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>xx<TRNAMT>-1<FITID>A5</STMTTRN>
</BANKTRANLIST></STMTRS></STMTTRNRS></BANKMSGSRSV1></OFX>`;
  it("OFX: linhas, FITID, dicas de transferência/fatura e linhas inválidas", () => {
    const p = parseOFX(OFX);
    expect(p.lines.map((l) => [l.id, l.date, l.amount])).toEqual([["ofx:A1", "2026-11-03", -8500], ["ofx:A2", "2026-11-05", 250000], ["ofx:A3", "2026-11-06", -30000], ["ofx:A4", "2026-11-07", -90000]]);
    expect(p.lines[2].hint).toBe("transfer"); expect(p.lines[3].hint).toBe("card_payment");
    expect(p.skipped).toBe(1); expect(p.period).toEqual({ from: "2026-11-03", to: "2026-11-07" });
  });
  it("CSV com ponto e vírgula, colunas débito/crédito e cabeçalho após linhas de título", () => {
    const csv = "Extrato Conta Corrente\nData;Histórico;Débito;Crédito;Saldo\n01/11/2026;Padaria Central;12,50;;100\n02/11/2026;Salário;;3.000,00;3087,5\n";
    const p = parseStatement(csv)!;
    expect(p.format).toBe("csv");
    expect(p.lines.map((l) => [l.date, l.amount, l.description])).toEqual([["2026-11-01", -1250, "Padaria Central"], ["2026-11-02", 300000, "Salário"]]);
  });
  it("CSV do tipo Nubank (vírgula, valor com sinal) e linhas repetidas com ids distintos", () => {
    const p = parseCSV("Data,Valor,Identificador,Descrição\n03/11/2026,-85.00,abc,Mercado\n03/11/2026,-85.00,abd,Mercado\n");
    expect(p.lines).toHaveLength(2);
    expect(new Set(p.lines.map((l) => l.id)).size).toBe(2);
    expect(p.lines[0].amount).toBe(-8500);
  });
  it("decodifica Windows-1252 (comum em OFX de bancos brasileiros)", () => {
    expect(decodeText(new Uint8Array([0x50, 0xe3, 0x6f]))).toBe("Pão");
  });
  it("arquivo sem estrutura não é extrato", () => expect(parseStatement("olá mundo")).toBeNull());

  it("conciliação: existente, conta em aberto, divergências, duplicidade, já importada e transferências", () => {
    const acc = "acc";
    const lines = parseOFX(OFX).lines.concat([
      { id: "x1", date: "2026-11-10", amount: -4000, description: "Farmácia", hint: null },
      { id: "x2", date: "2026-11-11", amount: -5555, description: "Uber", hint: null },
      { id: "x3", date: "2026-11-12", amount: -7000, description: "Padaria", hint: null },
      { id: "x4", date: "2026-11-12", amount: -7000, description: "Padaria", hint: null },
    ]);
    const L: LedgerTx[] = [
      { id: "t1", type: "expense", status: "paid", amount: 8500, date: "2026-11-02", description: "Mercado Bom", account_id: acc, to_account_id: null, external_id: null },
      { id: "t2", type: "income", status: "pending", amount: 250000, date: "2026-11-08", description: "Cliente", account_id: null, to_account_id: null, external_id: null },
      { id: "t3", type: "expense", status: "paid", amount: 4000, date: "2026-11-18", description: "Remédio", account_id: acc, to_account_id: null, external_id: null },
      { id: "t4", type: "expense", status: "paid", amount: 5000, date: "2026-11-11", description: "Uber", account_id: acc, to_account_id: null, external_id: null },
      { id: "t5", type: "expense", status: "paid", amount: 1, date: "2026-01-01", description: "x", account_id: acc, to_account_id: null, external_id: "ofx:A4" },
      { id: "t6", type: "expense", status: "paid", amount: 8500, date: "2026-11-03", description: "Outra conta", account_id: "outra", to_account_id: null, external_id: null },
    ];
    const r = Object.fromEntries(reconcile(lines, L, acc).map((x) => [x.id, x]));
    expect(r["ofx:A1"]).toMatchObject({ status: "existing", matchId: "t1", decision: "link" });
    expect(r["ofx:A2"]).toMatchObject({ status: "pending_match", matchId: "t2", decision: "settle" });
    expect(r["ofx:A3"]).toMatchObject({ status: "new", decision: "skip" });          // transferência: nunca vira despesa por padrão
    expect(r["ofx:A4"]).toMatchObject({ status: "imported", decision: "skip" });
    expect(r["x1"]).toMatchObject({ status: "date_diff", matchId: "t3" });
    expect(r["x2"]).toMatchObject({ status: "amount_diff", matchId: "t4" });
    expect(r["x3"]).toMatchObject({ status: "new", decision: "create" });
    expect(r["x4"]).toMatchObject({ status: "possible_dup", decision: "skip" });
  });
});

describe("texto: conta, cartão e cliente citados", () => {
  const refs = { accounts: [{ id: "a-nu", name: "Nubank" }, { id: "a-cash", name: "Dinheiro" }, { id: "a-mp", name: "Mercado Pago" }], cards: [{ id: "k-nu", name: "Cartão Nubank" }, { id: "k-visa", name: "Visa Itaú" }], contacts: [{ id: "ct-joao", name: "João Silva", kind: "client" }] };
  it("cartão citado", () => expect(detectMentions("Hoje gastei 85 reais no mercado no cartão Nubank", refs, "expense").cardId).toBe("k-nu"));
  it("'no mercado' não vira a conta Mercado Pago", () => expect(detectMentions("gastei 50 no mercado", refs, "expense")).toMatchObject({ accountId: null, cardId: null }));
  it("dinheiro → conta de dinheiro", () => expect(detectMentions("Paguei 120 reais de combustível no dinheiro", refs, "expense").accountId).toBe("a-cash"));
  it("cliente citado (só se cadastrado)", () => {
    expect(detectMentions("Recebi um Pix de 500 reais do cliente João", refs, "income")).toMatchObject({ contactId: "ct-joao" });
    expect(detectMentions("Recebi 500 do cliente Pedro", refs, "income").contactId).toBeNull();
  });
  it("receita nunca vai para cartão", () => expect(detectMentions("recebi 100 no cartão Nubank", refs, "income").cardId).toBeNull());
  it("descrição limpa sem a forma de pagamento", () => expect(cleanDescription("Mercado cartão Nubank", ["no cartao nubank"], ["Cartão Nubank"])).toBe("Mercado"));
});

describe("documentos: o que representam", () => {
  const raw = (p: Partial<RawExtraction>): RawExtraction => ({ is_financial_document: true, document_type: "comprovante_pix", merchant_name: "Maria", cnpj: null, date: "2026-11-20", time: null, total: 500, discount: null, taxes: null, number: null, series: null, access_key: null, payment_method: "pix", installments: null, items: [], category: null, confidence: { total: "high", date: "high", merchant: "high" }, movement: "transfer", payer_name: "Nicolau Teste", payee_name: "Maria Souza", ...p });
  const owners = ["Nicolau Teste"];
  const n = (p: Partial<RawExtraction>) => normalizeExtraction(raw(p), { today: "2026-11-29", categoryNames: [] });
  it("Pix enviado pelo titular → despesa", () => expect(classifyDocument(n({}), { owners, matchesExisting: false })).toEqual({ classification: "expense", typeLow: false }));
  it("Pix recebido pelo titular → receita", () => expect(classifyDocument(n({ payer_name: "Maria Souza", payee_name: "NICOLAU TESTE" }), { owners, matchesExisting: false }).classification).toBe("income"));
  it("Pix entre contas do titular → transferência", () => expect(classifyDocument(n({ payee_name: "Nicolau Teste" }), { owners, matchesExisting: false }).classification).toBe("transfer"));
  it("pagador desconhecido → despesa com tipo a conferir", () => expect(classifyDocument(n({ payer_name: null }), { owners, matchesExisting: false }).typeLow).toBe(true));
  it("comprovante de algo já lançado → existente", () => expect(classifyDocument(n({}), { owners, matchesExisting: true }).classification).toBe("existing"));
  it("boleto → conta a pagar com vencimento futuro aceito", () => {
    const s = n({ movement: "bill", document_type: "boleto", due_date: "2026-12-10" });
    expect(s.dueDate).toBe("2026-12-10");
    expect(classifyDocument(s, { owners, matchesExisting: false }).classification).toBe("payment");
  });
  it("não financeiro → sem movimentação", () => expect(classifyDocument(n({ is_financial_document: false }), { owners, matchesExisting: false }).classification).toBe("none"));
  it("comparação de nomes exige coincidência real", () => { expect(sameOwner("Maria Souza", owners)).toBe(false); expect(sameOwner("NICOLAU TESTE LTDA", owners)).toBe(true); });
});

describe("lançamento por texto: exemplos reais", () => {
  const refs = { accounts: [{ id: "a-nu", name: "Nubank" }, { id: "a-cash", name: "Dinheiro" }], cards: [{ id: "k-nu", name: "Nubank" }], contacts: [{ id: "ct", name: "João", kind: "client" }] };
  const run = (t: string) => { const p = parseEntryText(t, "2026-11-29"); const m = detectMentions(t, refs, p.type); return { ...p, desc: cleanDescription(p.description, m.remove, []), m }; };
  it.each([
    ["Hoje gastei 85 reais no mercado no cartão Nubank.", "expense", 8500, "Mercado", null],
    ["Recebi 2.500 reais de um serviço.", "income", 250000, "Serviço", null],
    ["Paguei 120 reais de combustível no dinheiro.", "expense", 12000, "Combustível", null],
    ["Comprei uma peça para minha moto por 180 reais em três vezes.", "expense", 18000, "Peça moto", 3],
    ["Recebi um Pix de 500 reais do cliente João.", "income", 50000, "João", null],
  ])("%s", (t, type, amount, desc, inst) => {
    const r = run(t);
    expect(r.type).toBe(type); expect(r.amount).toBe(amount); expect(r.desc).toBe(desc); expect(r.installments).toBe(inst);
  });
  it("cartão, dinheiro e cliente detectados", () => {
    expect(run("Hoje gastei 85 reais no mercado no cartão Nubank.").m.cardId).toBe("k-nu");
    expect(run("Paguei 120 reais de combustível no dinheiro.").m.accountId).toBe("a-cash");
    expect(run("Recebi um Pix de 500 reais do cliente João.").m.contactId).toBe("ct");
  });
});

describe("insights proativos", () => {
  let n = 0;
  const tx = (p: Partial<Tx>): Tx => ({ id: `t${++n}`, type: "expense", status: "paid", amount: 1000, description: "x", categoryId: null, accountId: "a1", toAccountId: null, cardId: null, invoiceMonth: null, contactId: null, date: "2026-11-10", competenceDate: p.date ?? "2026-11-10", dueDate: null, paidAt: "2026-11-10", paymentMethod: null, installmentGroup: null, installmentNumber: null, installmentTotal: null, parentId: null, tags: [], ...p });
  const base = { kind: "personal" as const, basePath: "/w/x", today: "2026-11-20", categories: [], budgets: [], goals: [], balance: 100000 };
  it("contas que vencem em 5 dias, com período", () => {
    const i = generateInsights({ ...base, txs: [tx({ status: "pending", paidAt: null, dueDate: "2026-11-22", amount: 5000 }), tx({ status: "pending", paidAt: null, dueDate: "2026-11-30" })] }).find((x) => x.key.startsWith("duesoon"));
    expect(i?.title).toMatch(/1 conta/); expect(i?.basis).toMatch(/20\/11\/2026/);
  });
  it("previsão de saldo é marcada como estimativa", () => {
    const i = generateInsights({ ...base, forecastBalance: 125000, txs: [tx({}), tx({}), tx({})] }).find((x) => x.key.startsWith("forecast"));
    expect(i?.estimate).toBe(true); expect(i?.title).toMatch(/1\.250,00/);
  });
  it("assinaturas recorrentes nos 3 meses fechados", () => {
    const txs = ["2026-08-05", "2026-09-05", "2026-10-05"].flatMap((d) => [tx({ description: "Netflix", amount: 5590, date: d }), tx({ description: "Mercado", amount: 30000, date: d })]);
    const i = generateInsights({ ...base, txs }).find((x) => x.key.startsWith("subs"));
    expect(i?.description).toMatch(/Netflix/); expect(i?.description).not.toMatch(/Mercado/);
  });
  it("mais compras parceladas que no mês anterior", () => {
    const txs = [tx({ installmentGroup: "g1", installmentNumber: 1, date: "2026-11-02" }), tx({ installmentGroup: "g2", installmentNumber: 1, date: "2026-11-03" }), tx({ installmentGroup: "g0", installmentNumber: 1, date: "2026-10-03" })];
    expect(generateInsights({ ...base, txs }).some((x) => x.key.startsWith("installments"))).toBe(true);
  });
});

describe("parcelamento: total ou valor da parcela", () => {
  it("valor total é dividido; a 1ª parcela absorve os centavos", () => {
    expect(installmentAmounts(2990, 24, "total")).toEqual({ total: 2990, parcels: [1-1+2990 - 124 * 23, ...Array(23).fill(124)] });
  });
  it("valor da parcela é multiplicado pelo número de parcelas", () => {
    const r = installmentAmounts(2990, 24, "parcela");
    expect(r.total).toBe(71760); expect(r.parcels).toHaveLength(24); expect(r.parcels.every((p) => p === 2990)).toBe(true);
  });
  it("à vista não muda nada", () => expect(installmentAmounts(5000, 1, "parcela")).toEqual({ total: 5000, parcels: [5000] }));
  it("texto “3x de 60” é valor da parcela; “180 em três vezes” é total", () => {
    const a = parseEntryText("comprei um tênis em 3x de 60 reais no cartão", "2026-12-01");
    expect(a).toMatchObject({ amount: 6000, installments: 3, amountIsInstallment: true });
    const b = parseEntryText("Comprei uma peça por 180 reais em três vezes", "2026-12-01");
    expect(b).toMatchObject({ amount: 18000, installments: 3, amountIsInstallment: false });
  });
});

describe("limite do cartão: compras fora do limite e ajuste manual", () => {
  let n = 0;
  const card = { id: "k", name: "Visa", bank: null, limit: 100000, closingDay: 5, dueDay: 12 };
  const tx = (p: Partial<Tx>): Tx => ({ id: `c${++n}`, type: "expense", status: "paid", amount: 10000, description: "x", categoryId: null, accountId: null, toAccountId: null, cardId: "k", invoiceMonth: "2026-12-01", contactId: null, date: "2026-11-20", competenceDate: "2026-12-01", dueDate: null, paidAt: null, paymentMethod: "credit", installmentGroup: null, installmentNumber: null, installmentTotal: null, parentId: null, tags: [], ...p });
  it("compra marcada não ocupa limite, mas continua como dívida da fatura", () => {
    const l = cardLimit(card, [tx({}), tx({ amount: 5000, tags: [NO_LIMIT_TAG] })]);
    expect(l).toMatchObject({ used: 10000, debt: 15000, outside: 5000, available: 90000 });
  });
  it("pagamento cobre primeiro o que está fora do limite", () => {
    const l = cardLimit(card, [tx({}), tx({ amount: 5000, tags: [NO_LIMIT_TAG] }), tx({ type: "card_payment", amount: 8000, accountId: "a" })]);
    expect(l).toMatchObject({ used: 7000, debt: 7000, outside: 0 });
  });
  it("ajuste manual soma ao comprometido (calibrar com o banco)", () => {
    expect(cardLimit({ ...card, limitAdjustment: 2500 }, [tx({})])).toMatchObject({ used: 12500, available: 87500, usedRaw: 10000 });
    expect(cardLimit({ ...card, limitAdjustment: -2500 }, [tx({})]).available).toBe(92500);
  });
});
