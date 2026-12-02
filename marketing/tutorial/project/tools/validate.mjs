// Confere se toda captura/caixa citada nos roteiros existe em public/shots/layout.json.
import fs from "node:fs";
const L = JSON.parse(fs.readFileSync("public/shots/layout.json"));
let bad = 0;
for (const f of fs.readdirSync("src/data").filter((x) => x.endsWith(".script.json"))) {
  for (const b of JSON.parse(fs.readFileSync("src/data/" + f)).beats) {
    const v = b.v; if (v.k !== "shot" && v.k !== "phone") continue;
    const check = (shot, keys) => { if (!L[shot]) { console.log(f, b.id, "captura?", shot); bad++; return; } for (const k of [].concat(keys ?? []).filter(Boolean)) if (!L[shot].boxes[k.split("@")[0]]) { console.log(f, b.id, shot, "caixa?", k); bad++; } };
    check(v.s, [...[].concat(v.f ?? []), ...(v.hl ?? []), v.cur, ...(v.pan ?? [])]);
    if (v.then) check(v.then, [...[].concat(v.f2 ?? []), ...(v.hl2 ?? [])]);
  }
}
console.log(bad ? `${bad} problema(s)` : "ok");
