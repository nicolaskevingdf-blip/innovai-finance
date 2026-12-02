// Exporta o roteiro (script/*.mjs) para JSON (lido pelo gerador de voz e pelo Remotion) e gera os .md de roteiro e narração.
import fs from "node:fs";
const name = process.argv[2] ?? "tutorial";
let mod;
if (name.startsWith("micro-")) { const { micro } = await import("../script/micro.mjs"); mod = micro(name.slice(6)); }
else mod = await import(`../script/${name}.mjs`);
const { BEATS, CHAPTERS } = mod;
fs.writeFileSync(`src/data/${name}.script.json`, JSON.stringify({ chapters: CHAPTERS ?? [], beats: BEATS }, null, 1));
console.log(name, BEATS.length, "beats", BEATS.reduce((n, b) => n + (b.text?.length ?? 0), 0), "caracteres narrados");
