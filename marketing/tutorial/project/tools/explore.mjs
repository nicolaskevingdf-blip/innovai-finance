import { chromium } from "playwright";
const [wsP, wsB, out] = process.argv.slice(2);
const BASE = "http://127.0.0.1:3000";
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, locale: "pt-BR", timezoneId: "America/Sao_Paulo" });
const p = await ctx.newPage();
await p.goto(BASE + "/entrar"); await p.fill("input[name=email]", "ana.demo@exemplo.com"); await p.fill("input[name=password]", "demo-tutorial-2026");
await p.click("button[type=submit]"); await p.waitForURL(/\/w\//);
const P = (process.env.ONLY ?? "").split(",");
const B = (process.env.ONLYB ?? "").split(",");
for (const [ws, list, tag] of [[wsP, P, "p"], [wsB, B, "b"]]) for (const s of list) {
  await p.goto(`${BASE}/w/${ws}/${s}`, { waitUntil: "networkidle" }); await p.waitForTimeout(400);
  await p.screenshot({ path: `${out}/${tag}-${s.replace(/\//g, "_") || "inicio"}.png`, fullPage: true });
}
for (const s of ["conta", "inicio"]) { await p.goto(BASE + "/" + s, { waitUntil: "networkidle" }); await p.screenshot({ path: `${out}/x-${s}.png`, fullPage: true }); }
await b.close();
