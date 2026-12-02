import { open, shot, BASE } from "./capture-lib.mjs";
const { browser, page: p } = await open();
await p.goto(BASE + "/");
await shot(p, "acesso/site", { cta: p.getByRole("link", { name: "Criar conta" }).first(), entrar: p.getByRole("link", { name: "Entrar" }).first() });
await shot(p, "acesso/site-full", {}, { full: true });
await browser.close();
const m = await open({ mobile: true });
await m.page.goto(BASE + "/"); await shot(m.page, "acesso/site-celular", {});
await m.browser.close();
