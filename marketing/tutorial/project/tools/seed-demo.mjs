// Cria a conta de DEMONSTRAÇÃO usada nas gravações do tutorial — somente no Supabase LOCAL.
// Pessoa e empresa fictícias (Ana Souza / Café Aroma), valores inventados. Nunca rode contra produção.
// Uso (na raiz do repositório, com o app local em :3000):
//   set -a && . ./.env.local && set +a && node marketing/tutorial/project/tools/seed-demo.mjs
import { chromium } from "playwright";
import { createClient } from "@supabase/supabase-js";

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const SB_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
if (!/127\.0\.0\.1|localhost/.test(SB_URL ?? "")) throw new Error("Seed de demonstração só roda no Supabase local.");
export const DEMO = { email: "ana.demo@exemplo.com", password: "demo-tutorial-2026", name: "Ana Souza" };

// ---------- datas ----------
const BRT = new Date(Date.now() - 3 * 3600000);
const today = BRT.toISOString().slice(0, 10);
const Y = BRT.getUTCFullYear(), M = BRT.getUTCMonth() + 1;
const d = (monthsAgo, day) => { const dt = new Date(Date.UTC(Y, M - 1 - monthsAgo, day)); return dt.toISOString().slice(0, 10); };
const first = (iso) => iso.slice(0, 8) + "01";
const addM = (iso, n) => { const [y, m] = iso.split("-").map(Number); return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 10); };
const invoiceMonthFor = (purchase, closing, due) => { const [y, m, dd] = purchase.split("-").map(Number); const closesIn = dd >= closing ? m + 1 : m; return new Date(Date.UTC(y, closesIn - 1 + (due <= closing ? 1 : 0), 1)).toISOString().slice(0, 10); };
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const vary = (v, pct = 0.15) => Math.round(v * (1 + (rnd() * 2 - 1) * pct) * 100) / 100;

// ---------- 1) cadastro + onboarding pela interface real ----------
const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 1360, height: 900 } })).newPage();
await page.goto(BASE + "/cadastro");
await page.fill("input[name=name]", DEMO.name); await page.fill("input[name=email]", DEMO.email); await page.fill("input[name=password]", DEMO.password);
await page.check("input[name=terms]"); await page.click("button[type=submit]");
await page.waitForURL(/onboarding/, { timeout: 30000 });
await page.getByRole("button", { name: /^Finanças pessoais/ }).click();
await page.getByRole("button", { name: "Continuar" }).click();
await page.getByRole("button", { name: "Continuar" }).click();
await page.fill("input[name=account_name]", "Conta corrente"); await page.fill("input[name=account_balance]", "3.200,00");
await page.click("summary");
await page.fill("input[name=card_name]", "Cartão principal"); await page.fill("input[name=card_limit]", "6000"); await page.fill("input[name=card_closing]", "5"); await page.fill("input[name=card_due]", "12");
await page.getByRole("button", { name: "Começar a usar" }).click();
await page.waitForURL(/\/w\/[0-9a-f-]{36}$/, { timeout: 30000 });
const wsP = page.url().split("/w/")[1];
// ambiente empresarial
await page.goto(BASE + "/onboarding?tipo=empresa");
await page.fill("input[name=name]", "Café Aroma").catch(() => {});
await page.getByRole("button", { name: "Continuar" }).click();
await page.getByRole("button", { name: "Continuar" }).click();
await page.fill("input[name=account_name]", "Conta da empresa"); await page.fill("input[name=account_balance]", "18.500,00");
await page.getByRole("button", { name: "Começar a usar" }).click();
await page.waitForURL((u) => /\/w\/[0-9a-f-]{36}$/.test(u.pathname) && !u.pathname.includes(wsP), { timeout: 30000 });
const wsB = page.url().split("/w/")[1];
await browser.close();
console.log({ wsP, wsB });

// ---------- 2) histórico via API (RLS, como o próprio usuário) ----------
const sb = createClient(SB_URL, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false } });
const { data: auth, error: authErr } = await sb.auth.signInWithPassword({ email: DEMO.email, password: DEMO.password });
if (authErr) throw authErr;
const uid = auth.user.id;
const ok = (r) => { if (r.error) throw new Error(r.error.message); return r.data; };

async function refs(ws) {
  const cats = ok(await sb.from("categories").select("id,name,kind,parent_id").eq("workspace_id", ws));
  const accs = ok(await sb.from("financial_accounts").select("id,name,type").eq("workspace_id", ws));
  const cards = ok(await sb.from("credit_cards").select("id,name,closing_day,due_day").eq("workspace_id", ws));
  const cat = (n, kind = "expense") => { const c = cats.find((c) => c.name === n && c.kind === kind); if (!c) throw new Error("categoria " + n); return c.id; };
  return { cats, accs, cards, cat };
}

// ---------- pessoal ----------
{
  const ws = wsP; const R = await refs(ws);
  const conta = R.accs.find((a) => a.name === "Conta corrente").id;
  const carteira = R.accs.find((a) => a.type === "wallet" || a.type === "cash")?.id;
  const card = R.cards[0];
  const poup = ok(await sb.from("financial_accounts").insert({ workspace_id: ws, name: "Poupança", type: "savings", institution: "Banco digital", opening_balance: 4500, opening_date: d(3, 1) }).select("id").single()).id;
  await sb.from("financial_accounts").update({ opening_date: d(3, 1) }).eq("workspace_id", ws);
  if (carteira) await sb.from("financial_accounts").update({ opening_balance: 350 }).eq("id", carteira);

  const rows = [];
  const base = { workspace_id: ws, created_by: uid, source: "manual" };
  const paid = (type, amount, description, cat, date, method = "pix", acc = conta) => rows.push({ ...base, type, status: "paid", amount, description, category_id: cat, account_id: acc, date, competence_date: date, paid_at: date, payment_method: method });
  const pend = (type, amount, description, cat, date, method = "boleto") => rows.push({ ...base, type, status: "pending", amount, description, category_id: cat, account_id: conta, date, competence_date: date, due_date: date, payment_method: method });
  const onCard = (amount, description, cat, date) => { const inv = invoiceMonthFor(date, card.closing_day, card.due_day); rows.push({ ...base, type: "expense", status: "paid", amount, description, category_id: cat, card_id: card.id, account_id: null, invoice_month: inv, date, competence_date: inv, payment_method: "credit" }); };

  for (const ago of [3, 2, 1]) {
    paid("income", 6800, "Salário", R.cat("Salário", "income"), d(ago, 5), "transfer");
    if (ago !== 2) paid("income", vary(950), "Projeto de design (freela)", R.cat("Renda extra", "income"), d(ago, 18));
    paid("expense", 1900, "Aluguel do apartamento", R.cat("Aluguel"), d(ago, 8));
    paid("expense", 420, "Condomínio", R.cat("Condomínio"), d(ago, 10), "boleto");
    paid("expense", vary(185), "Conta de energia", R.cat("Energia"), d(ago, 12), "boleto");
    paid("expense", 119.9, "Internet fibra", R.cat("Internet"), d(ago, 15), "debit");
    paid("expense", 89.9, "Plano de celular", R.cat("Telefone"), d(ago, 20), "debit");
    paid("expense", 600, "Aporte reserva de emergência", R.cat("Investimentos"), d(ago, 6), "transfer");
    for (const day of [3, 10, 17, 24]) onCard(vary(290, 0.25), "Mercado do bairro", R.cat("Mercado"), d(ago, day));
    for (const day of [7, 21]) onCard(vary(95, 0.3), "Restaurante", R.cat("Restaurantes"), d(ago, day));
    for (const day of [9, 16, 23, 27]) onCard(vary(28, 0.35), "Corrida por aplicativo", R.cat("Aplicativos"), d(ago, day));
    onCard(vary(230), "Combustível", R.cat("Combustível"), d(ago, 13));
    onCard(55.9, "Streaming de vídeo", R.cat("Assinaturas"), d(ago, 11));
    onCard(21.9, "Streaming de música", R.cat("Assinaturas"), d(ago, 11));
    onCard(vary(70, 0.4), "Farmácia", R.cat("Farmácia"), d(ago, 19));
    onCard(vary(160, 0.4), "Cinema e jantar", R.cat("Lazer"), d(ago, 26));
    paid("expense", vary(48, 0.3), "Padaria", R.cat("Alimentação"), d(ago, 14), "cash", carteira ?? conta);
    if (ago === 2) onCard(vary(320), "Presente de aniversário", R.cat("Compras"), d(ago, 22));
  }
  // compra parcelada no cartão: notebook em 10x
  const grp = crypto.randomUUID(); const buy = d(2, 25);
  for (let i = 0; i < 10; i++) { const inv = addM(invoiceMonthFor(buy, card.closing_day, card.due_day), i); rows.push({ ...base, type: "expense", status: "paid", amount: 349.9, description: "Notebook", category_id: R.cat("Compras"), card_id: card.id, account_id: null, invoice_month: inv, date: buy, competence_date: inv, payment_method: "credit", installment_group: grp, installment_number: i + 1, installment_total: 10 }); }
  // pagamentos de faturas já vencidas
  for (const ago of [3, 2, 1]) { const inv = first(d(ago, 1)); const total = rows.filter((r) => r.card_id && r.invoice_month === inv).reduce((s, r) => s + r.amount, 0); rows.push({ ...base, type: "card_payment", status: "paid", amount: Math.round(total * 100) / 100, description: "Pagamento da fatura", account_id: conta, card_id: card.id, invoice_month: inv, date: d(ago, 12), competence_date: d(ago, 12), paid_at: d(ago, 12), payment_method: "debit" }); }
  // mês atual: o que já aconteceu + contas a pagar
  if (today >= d(0, 1)) onCard(vary(280), "Mercado do bairro", R.cat("Mercado"), d(0, 1));
  pend("income", 6800, "Salário", R.cat("Salário", "income"), d(0, 5), "transfer");
  pend("expense", 1900, "Aluguel do apartamento", R.cat("Aluguel"), d(0, 8), "pix");
  pend("expense", 420, "Condomínio", R.cat("Condomínio"), d(0, 10));
  pend("expense", 192.4, "Conta de energia", R.cat("Energia"), d(0, 12));
  pend("expense", 119.9, "Internet fibra", R.cat("Internet"), d(0, 15), "debit");
  pend("expense", 1180, "IPVA 2027 — 1ª parcela", R.cat("IPVA e licenciamento"), d(-1, 20));
  ok(await sb.from("transactions").insert(rows));

  // orçamento do mês e plano de renda
  const month = d(0, 1);
  const budget = { Moradia: 2500, Alimentação: 1900, Transporte: 500, Combustível: 300, Contas: 450, Lazer: 250, Assinaturas: 90, Compras: 750, Saúde: 150 };
  ok(await sb.from("budgets").insert(Object.entries(budget).map(([n, amount]) => ({ workspace_id: ws, category_id: R.cat(n), month, amount }))));
  ok(await sb.from("income_plans").upsert({ workspace_id: ws, month, expected_income: 7400, savings_target: 800 }));
  // metas
  const g1 = ok(await sb.from("goals").insert({ workspace_id: ws, name: "Reserva de emergência", kind: "emergency", target_amount: 15000, target_date: d(-10, 1) }).select("id").single()).id;
  const g2 = ok(await sb.from("goals").insert({ workspace_id: ws, name: "Viagem de férias", kind: "travel", target_amount: 6000, target_date: d(-7, 1) }).select("id").single()).id;
  ok(await sb.from("goal_contributions").insert([
    { workspace_id: ws, goal_id: g1, amount: 4500, date: d(3, 1), note: "Saldo inicial" },
    ...[3, 2, 1].map((a) => ({ workspace_id: ws, goal_id: g1, amount: 600, date: d(a, 6) })),
    ...[2, 1].map((a) => ({ workspace_id: ws, goal_id: g2, amount: 400, date: d(a, 20) })),
  ]));
  // dívida e patrimônio
  ok(await sb.from("debts").insert({ workspace_id: ws, creditor: "Financiamento do carro", description: "Financiamento em 48x", total_amount: 21600, installments_total: 48, installment_amount: 450, due_day: 20, start_date: d(20, 20), monthly_interest_rate: 1.39 }));
  const car = ok(await sb.from("assets").insert({ workspace_id: ws, side: "asset", type: "vehicle", name: "Carro (hatch 2022)" }).select("id").single()).id;
  const inv = ok(await sb.from("assets").insert({ workspace_id: ws, side: "asset", type: "investment", name: "Tesouro Selic" }).select("id").single()).id;
  ok(await sb.from("asset_values").insert([{ workspace_id: ws, asset_id: car, value: 62000, date: d(1, 1) }, { workspace_id: ws, asset_id: inv, value: 8200, date: d(1, 1) }]));
  console.log("pessoal:", rows.length, "lançamentos");
}

// ---------- empresa ----------
{
  const ws = wsB; const R = await refs(ws);
  const conta = R.accs.find((a) => a.name === "Conta da empresa").id;
  const caixa = R.accs.find((a) => a.type === "cash")?.id ?? conta;
  await sb.from("financial_accounts").update({ opening_date: d(3, 1) }).eq("workspace_id", ws);
  const contacts = ok(await sb.from("contacts").insert([
    { workspace_id: ws, kind: "client", name: "Escritório Vila Nova (coffee break)" },
    { workspace_id: ws, kind: "client", name: "Coworking Centro" },
    { workspace_id: ws, kind: "supplier", name: "Torrefação Serra Alta" },
    { workspace_id: ws, kind: "supplier", name: "Laticínios do Vale" },
    { workspace_id: ws, kind: "supplier", name: "Padaria Artesanal Trigo" },
  ]).select("id,name"));
  const C = (n) => contacts.find((c) => c.name.startsWith(n)).id;
  const rows = []; const base = { workspace_id: ws, created_by: uid, source: "manual" };
  const paid = (type, amount, description, cat, date, method = "pix", acc = conta, contact = null) => rows.push({ ...base, type, status: "paid", amount, description, category_id: cat, account_id: acc, contact_id: contact, date, competence_date: date, paid_at: date, payment_method: method });
  const pend = (type, amount, description, cat, date, method = "boleto", contact = null) => rows.push({ ...base, type, status: "pending", amount, description, category_id: cat, account_id: conta, contact_id: contact, date, competence_date: date, due_date: date, payment_method: method });
  const vendas = R.cat("Vendas", "income"), serv = R.cat("Serviços", "income");
  for (const ago of [3, 2, 1]) {
    for (const day of [2, 7, 14, 21, 28]) { paid("income", vary(3600, 0.15), "Vendas no cartão (semana)", vendas, d(ago, day), "debit"); paid("income", vary(950, 0.2), "Vendas em dinheiro (semana)", vendas, d(ago, day), "cash", caixa); }
    paid("income", vary(1450), "Coffee break mensal", serv, d(ago, 16), "pix", conta, C("Escritório"));
    paid("expense", vary(2100, 0.1), "Café em grãos", R.cat("Mercadorias"), d(ago, 6), "boleto", conta, C("Torrefação"));
    paid("expense", vary(1350, 0.15), "Leite e derivados", R.cat("Insumos"), d(ago, 9), "boleto", conta, C("Laticínios"));
    paid("expense", vary(1600, 0.15), "Pães e salgados", R.cat("Mercadorias"), d(ago, 12), "pix", conta, C("Padaria"));
    paid("expense", 3800, "Aluguel do ponto", R.cat("Aluguel"), d(ago, 10));
    paid("expense", 5200, "Salários da equipe", R.cat("Salários"), d(ago, 5), "transfer");
    paid("expense", vary(890), "Energia e água", R.cat("Energia e água"), d(ago, 15), "boleto");
    paid("expense", 450, "Contabilidade", R.cat("Contabilidade"), d(ago, 20), "pix");
    paid("expense", vary(1250), "Impostos (Simples Nacional)", R.cat("Impostos"), d(ago, 20), "boleto");
    paid("expense", vary(380, 0.3), "Taxas das maquininhas", R.cat("Taxas"), d(ago, 28), "debit");
    paid("expense", vary(300, 0.3), "Anúncios nas redes", R.cat("Marketing"), d(ago, 18), "debit");
    paid("expense", 3000, "Pró-labore", R.cat("Pró-labore"), d(ago, 5), "transfer");
  }
  paid("income", vary(1150), "Vendas no cartão (dia)", vendas, d(0, 1), "debit");
  paid("income", vary(320), "Vendas em dinheiro (dia)", vendas, d(0, 1), "cash", caixa);
  pend("income", 6800, "Encomenda de Natal — cestas de café", serv, d(0, 15), "pix", C("Coworking"));
  pend("income", 4900, "Cestas corporativas de fim de ano", serv, d(0, 19), "pix", C("Escritório"));
  pend("income", 1450, "Coffee break mensal", serv, d(0, 16), "pix", C("Escritório"));
  pend("income", 980, "Evento de fim de ano", serv, d(0, 12), "pix", C("Coworking"));
  pend("expense", 2150, "Café em grãos", R.cat("Mercadorias"), d(0, 6), "boleto", C("Torrefação"));
  pend("expense", 1380, "Leite e derivados", R.cat("Insumos"), d(0, 9), "boleto", C("Laticínios"));
  pend("expense", 3800, "Aluguel do ponto", R.cat("Aluguel"), d(0, 10));
  pend("expense", 5200, "Salários da equipe", R.cat("Salários"), d(0, 5), "transfer");
  pend("expense", 1290, "Impostos (Simples Nacional)", R.cat("Impostos"), d(0, 20));
  pend("expense", 2400, "Máquina de espresso (entrada)", R.cat("Equipamentos"), d(-1, 8));
  ok(await sb.from("transactions").insert(rows));
  const g = ok(await sb.from("goals").insert({ workspace_id: ws, name: "Capital de giro (3 meses)", kind: "emergency", target_amount: 45000, target_date: d(-12, 1) }).select("id").single()).id;
  ok(await sb.from("goal_contributions").insert([3, 2, 1].map((a) => ({ workspace_id: ws, goal_id: g, amount: 2500, date: d(a, 28) }))));
  console.log("empresa:", rows.length, "lançamentos");
}
console.log(JSON.stringify({ wsP, wsB }));
