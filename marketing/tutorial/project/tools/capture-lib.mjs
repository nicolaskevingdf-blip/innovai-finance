// Utilitários de captura das telas REAIS do app (rodando localmente com a conta de demonstração).
// Cada captura salva um PNG em 2x e, em public/shots/layout.json, as caixas (em px CSS) dos elementos
// que a animação vai destacar — assim zooms, cursores e realces caem exatamente sobre a interface real.
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

export const BASE = process.env.BASE_URL ?? "http://127.0.0.1:3000";
export const DEMO = { email: "ana.demo@exemplo.com", password: "demo-tutorial-2026" };
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
export const OUT = path.join(ROOT, "public/shots");
const LAYOUT = path.join(OUT, "layout.json");

export function loadLayout() { try { return JSON.parse(fs.readFileSync(LAYOUT, "utf8")); } catch { return {}; } }
export function saveLayout(l) { fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(LAYOUT, JSON.stringify(l, null, 1)); }

export async function open({ mobile = false } = {}) {
  const browser = await chromium.launch({ channel: "chromium", args: ["--lang=pt-BR", "--font-render-hinting=none"], env: { ...process.env, LANG: "pt_BR.UTF-8", LANGUAGE: "pt_BR" } });
  const ctx = await browser.newContext(mobile
    ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, locale: "pt-BR", timezoneId: "America/Sao_Paulo" }
    : { viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 2, locale: "pt-BR", timezoneId: "America/Sao_Paulo" });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.log("  [pageerror]", e.message.slice(0, 120)));
  return { browser, ctx, page };
}

export async function login(page, who = DEMO) {
  await page.goto(BASE + "/entrar");
  await page.fill("input[name=email]", who.email); await page.fill("input[name=password]", who.password);
  await page.click("button[type=submit]"); await page.waitForURL(/\/w\//, { timeout: 30000 });
}

/** Esconde o "N" de desenvolvimento do Next, o cursor de texto e animações de entrada (estado estável). */
export async function settle(page, ms = 500) {
  await page.addStyleTag({ content: "nextjs-portal{display:none!important} *{caret-color:transparent!important}" }).catch(() => {});
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(ms);
}

/**
 * Salva a captura `name` e as caixas dos alvos.
 * targets: { chave: Locator | string(seletor) } → layout[name].boxes[chave] = {x,y,w,h} relativos à captura.
 * opts.full: página inteira; opts.clip: recorte {x,y,width,height}.
 */
export async function shot(page, name, targets = {}, opts = {}) {
  const layout = loadLayout();
  const file = path.join(OUT, name + ".png");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  await settle(page, opts.wait ?? 450);
  const scrollY = await page.evaluate(() => window.scrollY);
  const boxes = {};
  for (const [k, t] of Object.entries(targets)) {
    // o <dialog> ocupa a tela toda (fundo); o painel visível é o primeiro filho
    const sel = t === "dialog[open]" ? "dialog[open] > div" : t;
    const loc = typeof sel === "string" ? page.locator(sel).first() : sel.first();
    const b = await loc.boundingBox().catch(() => null);
    if (!b) { console.log(`  ! alvo não encontrado: ${name}.${k}`); continue; }
    const ox = opts.clip?.x ?? 0, oy = (opts.clip?.y ?? 0) - (opts.full ? scrollY : 0);
    boxes[k] = { x: Math.round(b.x - ox), y: Math.round(b.y - oy), w: Math.round(b.width), h: Math.round(b.height) };
  }
  await page.screenshot({ path: file, fullPage: !!opts.full, clip: opts.clip, animations: "disabled" });
  const vp = page.viewportSize();
  const size = opts.clip ? { w: opts.clip.width, h: opts.clip.height } : opts.full ? await page.evaluate(() => ({ w: document.documentElement.scrollWidth, h: document.documentElement.scrollHeight })) : { w: vp.width, h: vp.height };
  layout[name] = { file: `shots/${name}.png`, ...size, boxes };
  saveLayout(layout);
  console.log("  ✓", name, Object.keys(boxes).join(","));
}

/** Cartão (<section class="card">) que contém o texto. */
export const card = (page, text) => page.locator(".card").filter({ hasText: text }).last();
