// E2E do Innovai Radar (somente ambiente LOCAL: usa psql no banco local para promover o admin).
// Uso: app rodando em BASE_URL (padrão http://127.0.0.1:3000) + `npm run test:e2e:radar`
import { chromium } from "playwright";
import { execSync } from "node:child_process";
const BASE = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const DB = process.env.LOCAL_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const SB_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:54321", SB_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const sql = (q) => execSync(`psql "${DB}" -At -c "${q.replace(/"/g, '\\"')}"`).toString().trim();
const stamp = Date.now(), admin = `radar${stamp}@teste.dev`, comum = `comum${stamp}@teste.dev`, password = "senha12345";
for (const email of [admin, comum]) {
  const r = await fetch(`${SB_URL}/auth/v1/signup`, { method: "POST", headers: { apikey: SB_KEY, "content-type": "application/json" }, body: JSON.stringify({ email, password }) });
  if (!r.ok) throw new Error("signup " + r.status);
}
sql(`insert into platform_admins select id from auth.users where email = '${admin}'`);
const results = [];
const step = async (name, fn) => { try { await fn(); results.push([name, true]); console.log("  ✓", name); } catch (e) { results.push([name, false]); console.log("  ✗", name, "—", String(e.message ?? e).split("\n")[0]); } };
const expect = (c, m) => { if (!c) throw new Error(m); };
const b = await chromium.launch();
const login = async (ctx, email) => { const p = await ctx.newPage(); await p.goto(BASE + "/entrar"); await p.fill("input[name=email]", email); await p.fill("input[name=password]", password); await p.click("button[type=submit]"); await p.waitForURL(/inicio|onboarding|\/w\//, { timeout: 20000 }); return p; };

console.log("Innovai Radar");
await step("usuário comum não enxerga o Radar (404)", async () => {
  const ctx = await b.newContext(); const p = await login(ctx, comum);
  const r = await p.goto(BASE + "/radar"); expect(r.status() === 404, "status " + r.status()); await ctx.close();
});
const ctx = await b.newContext({ viewport: { width: 1360, height: 900 } });
const p = await login(ctx, admin); const errors = []; p.on("pageerror", (e) => errors.push(e.message));
await step("admin carrega a pesquisa versionada", async () => {
  await p.goto(BASE + "/radar");
  if (await p.$("text=Carregar pesquisa")) { await p.click("button:has-text('Carregar pesquisa')"); await p.waitForSelector("text=Concorrentes analisados", { timeout: 30000 }); }
  await p.goto(BASE + "/radar"); await p.waitForSelector("text=Concorrentes analisados");
  expect(Number(sql("select count(*) from radar_competitors")) >= 18, "concorrentes não importados");
});
await step("reimportar não duplica fontes nem oportunidades", async () => {
  const before = sql("select (select count(*) from radar_sources)||'/'||(select count(*) from radar_opportunities)||'/'||(select count(*) from radar_findings)");
  await p.goto(BASE + "/radar/pesquisas"); await p.click("button:has-text('Reimportar pesquisa')"); await p.waitForSelector("text=importada", { timeout: 30000 });
  const after = sql("select (select count(*) from radar_sources)||'/'||(select count(*) from radar_opportunities)||'/'||(select count(*) from radar_findings)");
  expect(before === after, `antes ${before}, depois ${after}`);
});
await step("ficha do concorrente mostra recursos com evidência e fonte", async () => {
  await p.goto(BASE + "/radar/concorrentes/monarch"); await p.waitForSelector("text=Recursos");
  const t = await p.textContent("main"); expect(t.includes("Assistente de IA") && t.includes("Não confirmado"), "ficha incompleta");
});
await step("nota exige justificativa e entra no ranking", async () => {
  await p.goto(BASE + "/radar/notas?c=ia"); await p.click("button:has-text('Nova nota')"); await p.waitForSelector("dialog[open]");
  await p.selectOption("dialog[open] select[name=competitor_id]", { label: "Monarch Money" }); await p.selectOption("dialog[open] select[name=criterion]", "ia");
  await p.fill("dialog[open] input[name=score]", "8"); await p.fill("dialog[open] textarea[name=justification]", "Assistente, insights e resumo semanal documentados");
  await p.fill("dialog[open] textarea[name=evidence]", "Página oficial de ajuda sobre IA"); await p.fill("dialog[open] input[name=source_url]", "https://help.monarch.com/");
  await p.click("dialog[open] button:has-text('Registrar nota')"); await p.waitForSelector("dialog[open] >> text=Nota registrada", { timeout: 15000 });
  await p.keyboard.press("Escape"); await p.goto(BASE + "/radar/notas?c=ia"); expect((await p.textContent("main")).includes("8.0"), "nota fora do ranking");
});
await step("matriz e oportunidades sem rolagem lateral no celular", async () => {
  const m = await b.newContext({ viewport: { width: 360, height: 780 } }); const mp = await login(m, admin);
  for (const path of ["", "/comparar", "/oportunidades", "/concorrentes/conta-azul", "/funcionalidades", "/notas"]) {
    await mp.goto(BASE + "/radar" + path); await mp.waitForLoadState("networkidle");
    const over = await mp.evaluate(() => document.documentElement.scrollWidth - innerWidth); expect(over <= 0, `${path || "/"}: ${over}px`);
  }
  await m.close();
});
await step("nenhum erro de JavaScript", async () => expect(!errors.length, errors.join(" | ")));
await b.close();
const failed = results.filter(([, ok]) => !ok).length;
console.log(`\n${results.length - failed}/${results.length} cenários passaram`);
process.exit(failed ? 1 : 0);
