// Refaz os dados da conta PESSOAL de demonstração (Ana / "Minhas finanças") com valores mais baixos,
// para as capturas do vídeo de pré-lançamento. A empresa (Café Aroma) não é tocada.
// Só roda no Supabase LOCAL. Antes, apague os dados pessoais antigos (ver video/README ou o commit).
// Uso (na raiz do repositório):
//   set -a && . ./.env.local && set +a && node video/scripts/demo-pessoal-valores.mjs
import { createClient } from "@supabase/supabase-js";

const SB_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
if (!/127\.0\.0\.1|localhost/.test(SB_URL ?? "")) throw new Error("Só roda no Supabase local.");
const DEMO = { email: "ana.demo@exemplo.com", password: "demo-tutorial-2026" };

const BRT = new Date(Date.now() - 3 * 3600000);
const Y = BRT.getUTCFullYear(), M = BRT.getUTCMonth() + 1;
const d = (monthsAgo, day) => new Date(Date.UTC(Y, M - 1 - monthsAgo, day)).toISOString().slice(0, 10);
const first = (iso) => iso.slice(0, 8) + "01";
const addM = (iso, n) => { const [y, m] = iso.split("-").map(Number); return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 10); };
const invoiceMonthFor = (purchase, closing, due) => { const [y, m, dd] = purchase.split("-").map(Number); const closesIn = dd >= closing ? m + 1 : m; return new Date(Date.UTC(y, closesIn - 1 + (due <= closing ? 1 : 0), 1)).toISOString().slice(0, 10); };
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const vary = (v, pct = 0.15) => Math.round(v * (1 + (rnd() * 2 - 1) * pct) * 100) / 100;

const sb = createClient(SB_URL, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false } });
const { data: auth, error: authErr } = await sb.auth.signInWithPassword(DEMO);
if (authErr) throw authErr;
const uid = auth.user.id;
const ok = (r) => { if (r.error) throw new Error(r.error.message); return r.data; };

const ws = ok(await sb.from("workspaces").select("id,name").eq("name", "Minhas finanças").single()).id;
const cats = ok(await sb.from("categories").select("id,name,kind").eq("workspace_id", ws));
const cat = (n, kind = "expense") => { const c = cats.find((c) => c.name === n && c.kind === kind); if (!c) throw new Error("categoria " + n); return c.id; };
const accs = ok(await sb.from("financial_accounts").select("id,name,type").eq("workspace_id", ws));
const conta = accs.find((a) => a.name === "Conta corrente").id;
const carteira = accs.find((a) => a.type === "wallet" || a.type === "cash")?.id;
const poup = accs.find((a) => a.type === "savings")?.id;
const card = ok(await sb.from("credit_cards").select("id,closing_day,due_day").eq("workspace_id", ws))[0];

ok(await sb.from("financial_accounts").update({ opening_balance: Number(process.env.CONTA_INICIAL ?? 1200) }).eq("id", conta));
if (carteira) ok(await sb.from("financial_accounts").update({ opening_balance: 150 }).eq("id", carteira));
if (poup) ok(await sb.from("financial_accounts").update({ opening_balance: 1000 }).eq("id", poup));
ok(await sb.from("credit_cards").update({ limit_amount: 4500 }).eq("id", card.id));

const rows = [];
const base = { workspace_id: ws, created_by: uid, source: "manual" };
const paid = (type, amount, description, c, date, method = "pix", acc = conta) => rows.push({ ...base, type, status: "paid", amount, description, category_id: c, account_id: acc, date, competence_date: date, paid_at: date, payment_method: method });
const pend = (type, amount, description, c, date, method = "boleto") => rows.push({ ...base, type, status: "pending", amount, description, category_id: c, account_id: conta, date, competence_date: date, due_date: date, payment_method: method });
const onCard = (amount, description, c, date) => { const inv = invoiceMonthFor(date, card.closing_day, card.due_day); rows.push({ ...base, type: "expense", status: "paid", amount, description, category_id: c, card_id: card.id, account_id: null, invoice_month: inv, date, competence_date: inv, payment_method: "credit" }); };

for (const ago of [3, 2, 1]) {
  paid("income", 2900, "Salário", cat("Salário", "income"), d(ago, 5), "transfer");
  if (ago !== 2) paid("income", vary(420), "Projeto de design (freela)", cat("Renda extra", "income"), d(ago, 18));
  paid("expense", 950, "Aluguel do apartamento", cat("Aluguel"), d(ago, 8));
  paid("expense", 210, "Condomínio", cat("Condomínio"), d(ago, 10), "boleto");
  paid("expense", vary(110), "Conta de energia", cat("Energia"), d(ago, 12), "boleto");
  paid("expense", 99.9, "Internet fibra", cat("Internet"), d(ago, 15), "debit");
  paid("expense", 49.9, "Plano de celular", cat("Telefone"), d(ago, 20), "debit");
  paid("expense", 250, "Aporte reserva de emergência", cat("Investimentos"), d(ago, 6), "transfer");
  for (const day of [3, 10, 17, 24]) onCard(vary(165, 0.25), "Mercado do bairro", cat("Mercado"), d(ago, day));
  for (const day of [7, 21]) onCard(vary(55, 0.3), "Restaurante", cat("Restaurantes"), d(ago, day));
  for (const day of [9, 16, 23, 27]) onCard(vary(19, 0.35), "Corrida por aplicativo", cat("Aplicativos"), d(ago, day));
  onCard(vary(140), "Combustível", cat("Combustível"), d(ago, 13));
  onCard(39.9, "Streaming de vídeo", cat("Assinaturas"), d(ago, 11));
  onCard(21.9, "Streaming de música", cat("Assinaturas"), d(ago, 11));
  onCard(vary(45, 0.4), "Farmácia", cat("Farmácia"), d(ago, 19));
  onCard(vary(85, 0.4), "Cinema e jantar", cat("Lazer"), d(ago, 26));
  paid("expense", vary(30, 0.3), "Padaria", cat("Alimentação"), d(ago, 14), "cash", carteira ?? conta);
  if (ago === 2) onCard(vary(150), "Presente de aniversário", cat("Compras"), d(ago, 22));
}
const grp = crypto.randomUUID(); const buy = d(2, 25);
for (let i = 0; i < 10; i++) { const inv = addM(invoiceMonthFor(buy, card.closing_day, card.due_day), i); rows.push({ ...base, type: "expense", status: "paid", amount: 189.9, description: "Notebook", category_id: cat("Compras"), card_id: card.id, account_id: null, invoice_month: inv, date: buy, competence_date: inv, payment_method: "credit", installment_group: grp, installment_number: i + 1, installment_total: 10 }); }
for (const ago of [3, 2, 1]) { const inv = first(d(ago, 1)); const total = rows.filter((r) => r.card_id && r.invoice_month === inv).reduce((s, r) => s + r.amount, 0); rows.push({ ...base, type: "card_payment", status: "paid", amount: Math.round(total * 100) / 100, description: "Pagamento da fatura", account_id: conta, card_id: card.id, invoice_month: inv, date: d(ago, 12), competence_date: d(ago, 12), paid_at: d(ago, 12), payment_method: "debit" }); }
onCard(vary(150), "Mercado do bairro", cat("Mercado"), d(0, 1));
paid("income", 2900, "Salário", cat("Salário", "income"), d(0, 5), "transfer");
pend("expense", 950, "Aluguel do apartamento", cat("Aluguel"), d(0, 8), "pix");
pend("expense", 210, "Condomínio", cat("Condomínio"), d(0, 10));
pend("expense", 112.4, "Conta de energia", cat("Energia"), d(0, 12));
pend("expense", 99.9, "Internet fibra", cat("Internet"), d(0, 15), "debit");
pend("expense", 620, "IPVA 2027 — 1ª parcela", cat("IPVA e licenciamento"), d(-1, 20));
ok(await sb.from("transactions").insert(rows));

const month = d(0, 1);
const budget = { Moradia: 1250, Alimentação: 950, Transporte: 300, Combustível: 180, Contas: 270, Lazer: 120, Assinaturas: 70, Compras: 350, Saúde: 90 };
ok(await sb.from("budgets").insert(Object.entries(budget).map(([n, amount]) => ({ workspace_id: ws, category_id: cat(n), month, amount }))));
ok(await sb.from("income_plans").upsert({ workspace_id: ws, month, expected_income: 3300, savings_target: 300 }));
const g1 = ok(await sb.from("goals").insert({ workspace_id: ws, name: "Reserva de emergência", kind: "emergency", target_amount: 8000, target_date: d(-10, 1) }).select("id").single()).id;
const g2 = ok(await sb.from("goals").insert({ workspace_id: ws, name: "Viagem de férias", kind: "travel", target_amount: 3000, target_date: d(-7, 1) }).select("id").single()).id;
ok(await sb.from("goal_contributions").insert([
  { workspace_id: ws, goal_id: g1, amount: 2000, date: d(3, 1), note: "Saldo inicial" },
  ...[3, 2, 1].map((a) => ({ workspace_id: ws, goal_id: g1, amount: 250, date: d(a, 6) })),
  ...[2, 1].map((a) => ({ workspace_id: ws, goal_id: g2, amount: 200, date: d(a, 20) })),
]));
ok(await sb.from("debts").insert({ workspace_id: ws, creditor: "Financiamento do carro", description: "Financiamento em 48x", total_amount: 13920, installments_total: 48, installment_amount: 290, due_day: 20, start_date: d(20, 20), monthly_interest_rate: 1.39 }));
const car = ok(await sb.from("assets").insert({ workspace_id: ws, side: "asset", type: "vehicle", name: "Carro (hatch 2018)" }).select("id").single()).id;
const inv = ok(await sb.from("assets").insert({ workspace_id: ws, side: "asset", type: "investment", name: "Tesouro Selic" }).select("id").single()).id;
ok(await sb.from("asset_values").insert([{ workspace_id: ws, asset_id: car, value: 38000, date: d(1, 1) }, { workspace_id: ws, asset_id: inv, value: 3500, date: d(1, 1) }]));
console.log("pessoal:", rows.length, "lançamentos");
