// Renderiza vários quadros de conferência com um único bundle.
// Uso: node tools/stills.mjs <Composição> <pasta> <escala> <frame|beatId>...
import path from "node:path";
import fs from "node:fs";
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";
const [comp, out, scale, ...frames] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const serveUrl = await bundle({ entryPoint: path.resolve("src/index.ts") });
const browserExecutable = "/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell";
const composition = await selectComposition({ serveUrl, id: comp, browserExecutable });
for (const fr of frames) {
  const frame = Math.min(Number(fr), composition.durationInFrames - 1);
  await renderStill({ composition, serveUrl, frame, output: path.join(out, `f${String(frame).padStart(5, "0")}.png`), scale: Number(scale), browserExecutable, chromiumOptions: { gl: "swangle" } });
  process.stdout.write(".");
}
console.log(" ok", composition.durationInFrames);
