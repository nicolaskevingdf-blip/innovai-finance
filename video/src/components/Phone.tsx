import React from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";
import { C } from "../theme";
import { useLayout } from "../layout";

/** As capturas têm 780 × 1688 px (tela de 390 × 844 em 2x). Sobreposições usam essas coordenadas. */
export const SHOT_W = 780;
export const SHOT_H = 1688;
const BEZEL = 16;

export type Camera = { s: number; fx: number; fy: number };

/**
 * Celular com moldura escura, cantos arredondados e brilho verde suave.
 * `camera` aproxima a tela num ponto (fx, fy de 0 a 1) e o traz para perto do centro.
 */
export const Phone: React.FC<{ camera?: Camera; children: React.ReactNode; enter?: number }> = ({ camera = { s: 1, fx: 0.5, fy: 0.5 }, children, enter = 1 }) => {
  const L = useLayout();
  const screenH = L.phone.screenH;
  const screenW = (screenH * SHOT_W) / SHOT_H;
  const k = screenW / SHOT_W;
  const outerW = screenW + BEZEL * 2;
  const outerH = screenH + BEZEL * 2;

  // deslocamento do ponto de foco até o centro do celular, proporcional ao zoom
  const dx = (camera.fx - 0.5) * screenW;
  const dy = (camera.fy - 0.5) * screenH;
  const p = Math.min(1, Math.max(0, (camera.s - 1) / 0.6)) * 0.9;
  const tx = -(dx * camera.s - dx * (1 - p));
  const ty = -(dy * camera.s - dy * (1 - p));

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div
        style={{
          position: "absolute",
          left: L.phone.cx - outerW / 2,
          top: L.phone.top,
          width: outerW,
          height: outerH,
          translate: `${tx}px ${ty + (1 - enter) * 120}px`,
          scale: String(camera.s * (0.94 + 0.06 * enter)),
          opacity: enter,
          borderRadius: 74,
          background: "linear-gradient(160deg, #2a2a2a, #121212 40%, #0e0e0e)",
          boxShadow: `0 0 0 2px #2e2e2e, 0 50px 120px rgba(0,0,0,0.75), 0 0 140px rgba(166,255,0,0.13)`,
          padding: BEZEL,
        }}
      >
        <div style={{ position: "relative", width: screenW, height: screenH, borderRadius: 58, overflow: "hidden", background: C.bg }}>
          <div style={{ position: "absolute", left: 0, top: 0, width: SHOT_W, height: SHOT_H, scale: String(k), transformOrigin: "0 0" }}>{children}</div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

/** Uma captura de tela dentro do celular (com opacidade para trocar de tela). */
export const Screen: React.FC<{ name: string; opacity?: number }> = ({ name, opacity = 1 }) => (
  <Img src={staticFile(`screens/${name}.png`)} style={{ position: "absolute", left: 0, top: 0, width: SHOT_W, height: SHOT_H, opacity }} />
);

/** Retângulo em coordenadas da captura (px de 780 × 1688). */
export const Box: React.FC<{ x: number; y: number; w: number; h: number; style?: React.CSSProperties; children?: React.ReactNode }> = ({ x, y, w, h, style, children }) => (
  <div style={{ position: "absolute", left: x, top: y, width: w, height: h, ...style }}>{children}</div>
);
