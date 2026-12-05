// Gera roteiro.md, storyboard.md e narracao.md (em marketing/tutorial/) a partir dos roteiros e das durações reais da voz.
import fs from "node:fs";
const OUT = "..";
const load = (n) => ({ s: JSON.parse(fs.readFileSync(`src/data/${n}.script.json`)), t: JSON.parse(fs.readFileSync(`src/data/${n}.timing.json`)) });
const tc = (sec) => `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;
function timeline(n, tail = 0.45) {
  const { s, t } = load(n); let fr = 0;
  return { s, rows: s.beats.map((b) => { const vo = t[b.id] || 0; const secs = b.v.k === "chapter" && !vo ? 2.7 : Math.max(2.2, 0.3 + vo + tail + (b.v.c === "Outro" ? 2.5 : 0)); const r = { ...b, start: fr / 30, secs, vo }; fr += Math.round(secs * 30); return r; }), total: fr / 30 };
}
const CUSTOM = {
  Problem: "Motion design: cartões flutuantes (nota do mercado, parcela 3 de 10, boleto, fatura…) entram com mola e flutuam; na fase 2 desfocam e surge a pergunta em tipografia cinética.",
  Brand: "Monograma N montado peça a peça + wordmark INNOVAI letra a letra, brilho verde-limão, câmera recuando; frase-conceito.",
  Pillars: "Três cartões (Pessoal, Empresa, Inteligência artificial) entram em sequência com mola; ícones da própria biblioteca do app (Lucide).",
  Disclaimer: "Cartão com escudo: a IA ajuda, mas não substitui um profissional financeiro.",
  Snap: "Celular enquadrando o cupom FICTÍCIO (Mercado Bom Preço): foco, cantos de enquadramento, obturador e flash.",
  Scan: "Linha de varredura verde-limão percorre o cupom; os campos lidos (estabelecimento, data, total, pagamento, itens, categoria) entram no painel ao lado. Valores iguais aos da tela real de revisão.",
  Recap: "Grade com os 8 aprendizados acendendo em sequência.",
  Outro: "Logo, frase final, botão 'Comece hoje.', site e Instagram.",
};
function visual(v) {
  if (v.k === "chapter") return `Cartela de capítulo ${v.n} — “${v.t}” (${v.s}). Número gigante vazado, barra verde-limão, título palavra a palavra. SFX: whoosh + impacto.`;
  if (v.k === "custom") return CUSTOM[v.c] ?? v.c;
  if (v.k === "phone") return `Celular (captura real \`${v.s}\`) em 3D; realces: ${(v.hl ?? []).join(", ") || "—"}.`;
  const parts = [`Captura real \`${v.s}\``];
  parts.push(v.f ? `câmera enquadra **${[].concat(v.f).join(" + ")}**${v.z ? ` (zoom ×${v.z})` : ""}` : "visão geral da tela");
  if (v.pan) parts.push(`panorâmica até ${v.pan.join(" + ")}`);
  if (v.hl?.length) parts.push(`realces em sequência: ${v.hl.join(", ")}`);
  if (v.lb) parts.push(`rótulo “${v.lb}”`);
  if (v.cur) parts.push(`cursor vai até ${v.cur}${v.click ? " e clica" : ""}`);
  if (v.then) parts.push(`transição para \`${v.then}\`${v.hl2?.length ? ` (realce: ${v.hl2.join(", ")})` : ""}`);
  return parts.join("; ") + ".";
}
const tut = timeline("tutorial");
let roteiro = `# Roteiro — Tutorial Innovai Finance\n\nDuração final: **${tc(tut.total)}** (${tut.total.toFixed(1)} s) · 1920×1080 e 1080×1920 · 30 fps · narração em pt-BR.\n\nConceito: *Entenda suas finanças. Aprenda a usar a Innovai. Tenha mais clareza sobre seu dinheiro.*\n\n`;
let story = `# Storyboard — Tutorial Innovai Finance\n\nCada linha é um "beat" (uma fala + o que aparece). As capturas são telas REAIS do app (build de produção local) com a conta de demonstração fictícia. Coordenadas dos realces em \`project/public/shots/layout.json\`.\n\n| Tempo | Beat | Tela / animação | Fala |\n|---|---|---|---|\n`;
let narr = `# Narração — Tutorial Innovai Finance\n\nVoz: Piper \`pt_BR-faber-medium\` (pt-BR; modelo MIT, dados de treino CC0), gerada localmente. Pronúncias ajustadas: Innovai → “Inovái”, Finance → “Fáinens”, Insights → “Insáits”, PDF → “pê dê éfe”.\n\n`;
let lastCh = -1;
for (const r of tut.rows) {
  if (r.ch !== lastCh) { lastCh = r.ch; const [t, s] = tut.s.chapters[r.ch]; roteiro += `\n## ${r.ch ? `Capítulo ${r.ch} — ` : ""}${t} · ${tc(r.start)}\n${s ? `*${s}*\n` : ""}\n`; narr += `\n## ${t}\n\n`; }
  if (r.text) { roteiro += `- **${tc(r.start)}** ${r.text}\n`; narr += `${r.text}\n\n`; }
  story += `| ${tc(r.start)} | \`${r.id}\` | ${visual(r.v)} | ${r.text || "—"} |\n`;
}
for (const [n, label, tail] of [["apresentacao-60s", "Apresentação 60 s", 1.36], ["apresentacao-30s", "Apresentação 30 s", 2.0], ["apresentacao-15s", "Apresentação 15 s", 1.28], ["micro-como-lancar-nota-por-foto", "Mini tutorial — Nota fiscal por foto", 0.45], ["micro-como-registrar-um-gasto", "Mini tutorial — Registrar um gasto", 0.45], ["micro-entenda-o-saldo-disponivel", "Mini tutorial — Saldo disponível", 0.45], ["micro-fatura-e-parcelas-do-cartao", "Mini tutorial — Cartão de crédito", 0.45], ["micro-contas-do-mes", "Mini tutorial — Contas do mês", 0.45]]) {
  const x = timeline(n, tail);
  roteiro += `\n---\n\n## ${label} (${x.total.toFixed(1)} s)\n\n` + x.rows.filter((r) => r.text).map((r) => `- **${tc(r.start)}** ${r.text}`).join("\n") + "\n";
  story += `\n### ${label}\n\n| Tempo | Tela / animação | Fala |\n|---|---|---|\n` + x.rows.map((r) => `| ${tc(r.start)} | ${visual(r.v)} | ${r.text || "—"} |`).join("\n") + "\n";
  narr += `\n---\n\n## ${label}\n\n` + x.rows.filter((r) => r.text).map((r) => r.text).join("\n\n") + "\n";
}
fs.writeFileSync(`${OUT}/roteiro.md`, roteiro); fs.writeFileSync(`${OUT}/storyboard.md`, story); fs.writeFileSync(`${OUT}/narracao.md`, narr);
console.log("ok", tc(tut.total));
