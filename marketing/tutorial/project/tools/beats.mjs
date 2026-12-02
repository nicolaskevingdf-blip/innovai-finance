// Lista a linha do tempo (mesma regra de src/lib/timeline.ts): node tools/beats.mjs tutorial [pos=0.6]
import fs from "node:fs";
const [name, pos = "0.6", tail = "0.45"] = process.argv.slice(2);
const s = JSON.parse(fs.readFileSync(`src/data/${name}.script.json`)); const t = JSON.parse(fs.readFileSync(`src/data/${name}.timing.json`));
let fr = 0; const rows = [];
for (const b of s.beats) { const vo = t[b.id] || 0; const secs = b.v.k === "chapter" && !vo ? 2.7 : Math.max(2.2, 0.3 + vo + Number(tail) + (b.v.c === "Outro" ? 2.5 : 0)); const dur = Math.round(secs * 30); rows.push({ id: b.id, from: fr, dur, at: fr + Math.round(dur * Number(pos)) }); fr += dur; }
if (process.argv.includes("--json")) console.log(JSON.stringify(rows)); else { for (const r of rows) console.log(r.id, r.from, r.dur, r.at); console.log("total", fr, (fr / 30).toFixed(1) + "s"); }
