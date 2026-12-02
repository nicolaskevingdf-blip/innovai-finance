import React from "react";
import { AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import layoutJson from "../../public/shots/layout.json";
import { theme } from "../theme";
import { Box, union } from "../lib/timeline";

type Shot = { file: string; w: number; h: number; boxes: Record<string, Box> };
export const LAYOUT = layoutJson as unknown as Record<string, Shot>;
export const CHROME = 46; // barra do navegador (px do "mundo")

export type Cam = { cx: number; cy: number; s: number };
export type Area = { x: number; y: number; w: number; h: number };

export function shotOf(key: string): Shot {
  const s = LAYOUT[key];
  if (!s) throw new Error("Captura não encontrada: " + key);
  return s;
}

export function boxesOf(key: string, f: string | string[] | null | undefined): Box | null {
  if (!f) return null;
  const s = shotOf(key);
  // "chave@b" = metade de baixo da caixa (60%), "chave@t" = metade de cima
  const pick = (k: string): Box | undefined => {
    const [name, part] = k.split("@"); const b = s.boxes[name];
    if (!b || !part) return b;
    return part === "b" ? { x: b.x, y: b.y + b.h * 0.4, w: b.w, h: b.h * 0.6 } : { x: b.x, y: b.y, w: b.w, h: b.h * 0.6 };
  };
  const list = (Array.isArray(f) ? f : [f]).map(pick).filter(Boolean) as Box[];
  const u = union(list);
  return u ? { ...u, y: u.y + CHROME } : null;
}

/** Câmera que enquadra a caixa (ou a primeira "tela" da captura) dentro da área útil do palco. */
export function camFor(key: string, f: string | string[] | null | undefined, area: Area, z = 1): Cam {
  const s = shotOf(key);
  const W = s.w, H = s.h + CHROME;
  // visão geral: a janela ocupa a largura útil (o rodapé da página pode sair do quadro)
  const fitAll = Math.min((area.w * 0.94) / W, (area.h * 1.28) / Math.min(H, 1000 + CHROME));
  const box = boxesOf(key, f);
  let target: Box = box ?? { x: 0, y: 0, w: W, h: Math.min(H, 1000 + CHROME) };
  let sc = box ? Math.min((area.w * 0.78) / target.w, (area.h * 0.72) / target.h) : fitAll;
  sc = Math.max(fitAll, Math.min(2.1, sc)) * z;
  if (box && sc < fitAll * 1.02) sc = fitAll * z; // caixa grande: mostra a tela inteira
  const hw = area.w / 2 / sc, hh = area.h / 2 / sc;
  let cx = target.x + target.w / 2, cy = target.y + target.h / 2;
  cx = W > hw * 2 ? Math.min(Math.max(cx, hw), W - hw) : W / 2;
  cy = H > hh * 2 ? Math.min(Math.max(cy, hh), H - hh) : H / 2;
  if (!box && H > hh * 2) cy = hh; // sem foco: topo da página
  return { cx, cy, s: sc };
}

export function mixCam(a: Cam, b: Cam, t: number): Cam {
  const ls = Math.log(a.s) + (Math.log(b.s) - Math.log(a.s)) * t;
  return { cx: a.cx + (b.cx - a.cx) * t, cy: a.cy + (b.cy - a.cy) * t, s: Math.exp(ls) };
}

export const toScreen = (cam: Cam, area: Area, p: { x: number; y: number }) => ({
  x: area.x + area.w / 2 + (p.x - cam.cx) * cam.s,
  y: area.y + area.h / 2 + (p.y - cam.cy) * cam.s,
});

/** A janela do app (barra do navegador + captura real) posicionada pela câmera. */
export const World: React.FC<{ shotKey: string; cam: Cam; area: Area; children?: React.ReactNode; tilt?: number }> = ({ shotKey, cam, area, children, tilt = 0 }) => {
  const s = shotOf(shotKey);
  const tx = area.x + area.w / 2 - cam.cx * cam.s, ty = area.y + area.h / 2 - cam.cy * cam.s;
  return (
    <AbsoluteFill style={{ perspective: 2400 }}>
      <div style={{ position: "absolute", left: 0, top: 0, width: s.w, transformOrigin: "0 0", transform: `translate(${tx}px, ${ty}px) scale(${cam.s}) rotateX(${tilt}deg)` }}>
        <div style={{ borderRadius: 14, overflow: "hidden", boxShadow: "0 50px 120px -30px rgba(0,0,0,0.85), 0 0 0 1px rgba(255,255,255,0.08)", background: theme.colors.bg }}>
          <Chrome w={s.w} />
          <Img src={staticFile(s.file)} style={{ width: s.w, height: s.h, display: "block" }} />
        </div>
        <div style={{ position: "absolute", left: 0, top: 0, width: s.w, height: s.h + CHROME }}>{children}</div>
      </div>
    </AbsoluteFill>
  );
};

const Chrome: React.FC<{ w: number }> = ({ w }) => (
  <div style={{ height: CHROME, width: w, background: "#151515", borderBottom: "1px solid #232323", display: "flex", alignItems: "center", gap: 9, padding: "0 18px", boxSizing: "border-box" }}>
    {["#ff5f57", "#febc2e", "#28c840"].map((c) => <span key={c} style={{ width: 12, height: 12, borderRadius: 6, background: c, opacity: 0.85 }} />)}
    <div style={{ marginLeft: 22, height: 28, flex: "0 1 520px", borderRadius: 8, background: "#0d0d0d", border: "1px solid #262626", display: "flex", alignItems: "center", padding: "0 14px", fontFamily: theme.font.sans, fontSize: 14, color: theme.colors.muted }}>
      <span style={{ color: theme.colors.lime, marginRight: 8, fontSize: 12 }}>●</span>innovaifinance.com.br
    </div>
  </div>
);

/** Realce: anel verde-limão que "respira", com holofote escurecendo o resto da tela. */
export const Ring: React.FC<{ box: Box; start: number; active: boolean; spot?: boolean }> = ({ box, start, active, spot }) => {
  const f = useCurrentFrame(); const { fps } = useVideoConfig();
  const k = spring({ frame: f - start, fps, config: theme.spring.snappy });
  if (f < start) return null;
  const pad = 8, breathe = active ? 1 + Math.sin((f - start) / 9) * 0.008 : 1;
  return (
    <div style={{ position: "absolute", left: box.x - pad, top: box.y - pad, width: box.w + pad * 2, height: box.h + pad * 2, borderRadius: 14,
      border: `3px solid ${theme.colors.lime}`, opacity: k * (active ? 1 : 0.35),
      boxShadow: `0 0 0 ${spot && active ? 9999 : 0}px rgba(0,0,0,${0.42 * k}), 0 0 32px rgba(166,255,0,${0.45 * k})`,
      transform: `scale(${interpolate(k, [0, 1], [1.12, 1]) * breathe})`, transformOrigin: "center" }} />
  );
};

/** Cursor de mouse com clique (onda). Coordenadas em px do palco. */
export const Cursor: React.FC<{ from: { x: number; y: number }; to: { x: number; y: number }; start: number; dur: number; clickAt?: number }> = ({ from, to, start, dur, clickAt }) => {
  const f = useCurrentFrame();
  if (f < start - 2) return null;
  const t = interpolate(f, [start, start + dur], [0, 1], { easing: theme.ease.camera, extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const arc = Math.sin(t * Math.PI) * 60;
  const x = from.x + (to.x - from.x) * t, y = from.y + (to.y - from.y) * t - arc;
  const press = clickAt !== undefined ? interpolate(f, [clickAt - 3, clickAt, clickAt + 5], [1, 0.82, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 1;
  const ripple = clickAt !== undefined && f >= clickAt ? interpolate(f, [clickAt, clickAt + 18], [0, 1], { extrapolateRight: "clamp" }) : 0;
  return (
    <>
      {ripple > 0 && ripple < 1 && <div style={{ position: "absolute", left: to.x - 40 * ripple, top: to.y - 40 * ripple, width: 80 * ripple, height: 80 * ripple, borderRadius: "50%", border: `3px solid ${theme.colors.lime}`, opacity: 1 - ripple }} />}
      <svg width={34} height={40} viewBox="0 0 24 28" style={{ position: "absolute", left: x - 4, top: y - 2, transform: `scale(${press})`, transformOrigin: "4px 2px", filter: "drop-shadow(0 6px 10px rgba(0,0,0,0.6))" }}>
        <path d="M2 1 L2 22 L7.5 17 L11 26 L14.5 24.5 L11 16 L18.5 16 Z" fill="#fff" stroke="#0b0b0b" strokeWidth={1.4} strokeLinejoin="round" />
      </svg>
    </>
  );
};

/** Rótulo em pílula verde-limão, preso à caixa realçada (coordenadas do palco). */
export const Label: React.FC<{ text: string; at: { x: number; y: number }; start: number }> = ({ text, at, start }) => {
  const f = useCurrentFrame(); const { fps } = useVideoConfig();
  const k = spring({ frame: f - start, fps, config: theme.spring.snappy });
  if (f < start) return null;
  return <div style={{ position: "absolute", left: at.x, top: at.y, transform: `translateY(${(1 - k) * 14}px)`, opacity: k, background: theme.colors.lime, color: theme.colors.limeInk,
    fontFamily: theme.font.display, fontWeight: 700, fontSize: 26, padding: "10px 18px", borderRadius: 999, boxShadow: "0 12px 30px rgba(0,0,0,0.5)", whiteSpace: "nowrap" }}>{text}</div>;
};
