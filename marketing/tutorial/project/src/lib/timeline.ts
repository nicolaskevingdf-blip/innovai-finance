import { FPS } from "../theme";

export type Box = { x: number; y: number; w: number; h: number };
export type Visual = {
  k: "chapter" | "shot" | "phone" | "custom";
  // chapter
  n?: string; t?: string; s?: string;
  // shot / phone
  f?: string | string[] | null; f2?: string | string[] | null; hl?: string[]; hl2?: string[]; lb?: string; cur?: string; click?: boolean;
  z?: number; then?: string; pan?: string[]; type?: string; scroll?: boolean;
  // custom
  c?: string; phase?: number;
};
export type Beat = { id: string; ch: number; text: string; say?: string; v: Visual };
export type ScriptData = { chapters: [string, string][]; beats: Beat[] };
export type Timed = Beat & { from: number; dur: number; vo: number; voFrom: number; idx: number; prev?: Timed; next?: Timed };

export const LEAD = 0.3;      // s antes da voz entrar
export const TAIL = 0.45;     // s de respiro depois da fala
export const CHAPTER_S = 2.7; // duração da cartela de capítulo
export const OVER = 12;       // frames de sobreposição entre beats (transições)

/** Converte roteiro + durações de voz em linha do tempo (frames). */
export function buildTimeline(script: ScriptData, timing: Record<string, number>, opts: { tail?: number; minS?: number } = {}): { beats: Timed[]; total: number } {
  let t = 0;
  const out: Timed[] = [];
  script.beats.forEach((b, idx) => {
    const vo = timing[b.id] ?? 0;
    const secs = b.v.k === "chapter" && !vo ? CHAPTER_S : Math.max(opts.minS ?? 2.2, LEAD + vo + (opts.tail ?? TAIL) + (b.v.k === "custom" && b.v.c === "Outro" ? 2.5 : 0));
    const dur = Math.round(secs * FPS);
    out.push({ ...b, from: t, dur, vo, voFrom: t + Math.round(LEAD * FPS), idx });
    t += dur;
  });
  out.forEach((b, i) => { b.prev = out[i - 1]; b.next = out[i + 1]; });
  return { beats: out, total: t + OVER };
}

/** Une várias caixas em uma. */
export function union(boxes: Box[]): Box | null {
  if (!boxes.length) return null;
  const x = Math.min(...boxes.map((b) => b.x)), y = Math.min(...boxes.map((b) => b.y));
  const r = Math.max(...boxes.map((b) => b.x + b.w)), btm = Math.max(...boxes.map((b) => b.y + b.h));
  return { x, y, w: r - x, h: btm - y };
}
