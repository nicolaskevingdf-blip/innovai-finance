// Gera legenda .srt a partir do roteiro + durações da voz (mesma divisão usada no vídeo).
// Uso: node tools/srt.mjs <roteiro> <tail> <maxChars> <saida.srt>
import fs from "node:fs";
import { timed } from "../src/lib/captions.js";
const [name, tail = "0.45", maxChars = "64", out] = process.argv.slice(2);
const s = JSON.parse(fs.readFileSync(`src/data/${name}.script.json`)); const t = JSON.parse(fs.readFileSync(`src/data/${name}.timing.json`));
const ts = (x) => { const ms = Math.round(x * 1000); const h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, sec = Math.floor(ms / 1000) % 60; return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")},${String(ms % 1000).padStart(3, "0")}`; };
let fr = 0, n = 0; const lines = [];
for (const b of s.beats) {
  const vo = t[b.id] || 0;
  const secs = b.v.k === "chapter" && !vo ? 2.7 : Math.max(2.2, 0.3 + vo + Number(tail) + (b.v.c === "Outro" ? 2.5 : 0));
  const dur = Math.round(secs * 30), voFrom = (fr + Math.round(0.3 * 30)) / 30;
  if (vo && b.text) for (const c of timed(b.text, vo, Number(maxChars))) lines.push(`${++n}\n${ts(voFrom + c.start)} --> ${ts(voFrom + c.end)}\n${c.text}\n`);
  fr += dur;
}
fs.writeFileSync(out, lines.join("\n"));
console.log(out, n, "legendas");
