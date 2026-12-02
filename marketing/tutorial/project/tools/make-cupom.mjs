// Gera o cupom FICTÍCIO usado na demonstração da leitura por foto (sem CNPJ/CPF reais).
import { chromium } from "playwright";
const today = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10).split("-").reverse().join("/");
const items = [["Arroz tipo 1 5kg", 1, 27.9], ["Feijão carioca 1kg", 2, 8.5], ["Café torrado 500g", 1, 19.9], ["Leite integral 1L", 6, 5.35], ["Frutas e verduras", 1, 52]];
const f = (n) => n.toFixed(2).replace(".", ",");
const html = `<html><body style="margin:0;background:#fff"><div id="c" style="width:420px;padding:28px 26px;font:15px/1.45 'DejaVu Sans Mono',monospace;color:#222;background:#fbfaf6">
<div style="text-align:center;font-weight:bold;font-size:18px">MERCADO BOM PREÇO</div>
<div style="text-align:center">Rua das Flores, 120 — Centro</div>
<div style="text-align:center;font-size:12px;margin-top:4px">DOCUMENTO FICTÍCIO — DEMONSTRAÇÃO</div>
<hr style="border:0;border-top:1px dashed #555">
<div style="text-align:center;font-weight:bold">CUPOM FISCAL ELETRÔNICO</div>
<div>Nº 004512 &nbsp; Série 1 &nbsp; ${today} 18:42</div>
<hr style="border:0;border-top:1px dashed #555">
${items.map(([d, q, u]) => `<div>${d}</div><div style="display:flex;justify-content:space-between"><span>&nbsp; ${q} x ${f(u)}</span><span>${f(q * u)}</span></div>`).join("")}
<hr style="border:0;border-top:1px dashed #555">
<div style="display:flex;justify-content:space-between;font-weight:bold;font-size:19px"><span>TOTAL R$</span><span>148,90</span></div>
<div style="display:flex;justify-content:space-between"><span>Cartão de débito</span><span>148,90</span></div>
<hr style="border:0;border-top:1px dashed #555">
<div style="text-align:center;font-size:13px">Obrigado pela preferência!</div>
<div style="height:40px;margin-top:10px;background:repeating-linear-gradient(90deg,#222 0 2px,transparent 2px 5px,#222 5px 6px,transparent 6px 9px)"></div>
</div></body></html>`;
const b = await chromium.launch();
const p = await (await b.newContext({ deviceScaleFactor: 2 })).newPage();
await p.setContent(html);
await p.locator("#c").screenshot({ path: process.argv[2] });
await b.close();
