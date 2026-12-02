// Divide a fala de cada beat em "páginas" de legenda (até 2 linhas), com tempo proporcional ao número de caracteres.
// Usado pelo vídeo (legenda gravada) e por tools/srt.mjs (arquivo .srt).
/** @param {string} text @param {number} maxChars */
export function pages(text, maxChars) {
  const words = text.replace(/\s+/g, " ").trim().split(" ");
  const out = []; let cur = "";
  for (const w of words) {
    const next = cur ? cur + " " + w : w;
    if (next.length > maxChars && cur) { out.push(cur); cur = w; }
    else cur = next;
    if (/[.!?:]$/.test(w) && cur.length > maxChars * 0.45) { out.push(cur); cur = ""; }
  }
  if (cur) out.push(cur);
  return out;
}
/** Retorna [{text, start, end}] em segundos relativos ao início da fala. */
export function timed(text, voSeconds, maxChars) {
  const ps = pages(text, maxChars);
  const total = ps.reduce((n, p) => n + p.length, 0) || 1;
  let t = 0;
  return ps.map((p) => { const d = (p.length / total) * voSeconds; const r = { text: p, start: t, end: t + d }; t += d; return r; });
}
