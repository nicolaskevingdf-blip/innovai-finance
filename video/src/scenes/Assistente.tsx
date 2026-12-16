import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { Backdrop, Scrim } from "../components/Backdrop";
import { Captions } from "../components/Caption";
import { Box, Phone, Screen } from "../components/Phone";
import { SCENES } from "../config";
import { cameraAt, fade } from "../lib/camera";
import { C, body } from "../theme";

const clamp = { extrapolateLeft: "clamp" as const, extrapolateRight: "clamp" as const };

/** Recorte de uma área da própria captura (para revelar as mensagens aos poucos). */
const Piece: React.FC<{ x: number; y: number; w: number; h: number; reveal: number; slide?: number }> = ({ x, y, w, h, reveal, slide = 0 }) => (
  <Box x={x} y={y} w={w} h={h * reveal} style={{ overflow: "hidden", opacity: Math.min(1, reveal * 3), translate: `0px ${slide}px` }}>
    <div style={{ position: "absolute", left: -x, top: -y }}><Screen name="20-assistente" /></div>
  </Box>
);

/** Cena 4 — Assistente: a pergunta aparece como mensagem e a resposta surge em seguida. */
export const Assistente: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = (x: number) => Math.round(x * fps);
  const qIn = s(0.6);
  const thinking = s(1.2);
  const aIn = s(2.0);
  const q = interpolate(frame, [qIn, qIn + 8], [0, 1], clamp);
  const a = interpolate(frame, [aIn, aIn + s(1.6)], [0, 1], clamp);
  const cam = cameraAt(frame, [
    { f: 0, s: 1.2, fx: 0.5, fy: 0.42 },
    { f: aIn, s: 1.45, fx: 0.5, fy: 0.36 },
    { f: s(5.5), s: 1.6, fx: 0.48, fy: 0.42 },
  ]);
  return (
    <AbsoluteFill>
      <Backdrop />
      <Phone camera={cam} enter={fade(frame, 0, 8)}>
        <Screen name="20-assistente" />
        {/* área de conversa vazia; as mensagens reais da captura são reveladas por cima */}
        <Box x={36} y={350} w={708} h={890} style={{ background: C.surface }} />
        <Piece x={200} y={370} w={524} h={100} reveal={q} slide={interpolate(q, [0, 1], [24, 0])} />
        {frame >= thinking && frame < aIn + 4 && (
          <Box x={70} y={500} w={600} h={60} style={{ fontFamily: body, fontSize: 27, color: "#a3a3a3", display: "flex", alignItems: "center", gap: 14, opacity: fade(frame, thinking, 6) }}>
            <span style={{ width: 22, height: 22, borderRadius: "50%", border: "4px solid #a3a3a3", borderTopColor: "transparent", rotate: `${frame * 18}deg` }} />
            Analisando seus dados…
          </Box>
        )}
        <Piece x={60} y={484} w={600} h={480} reveal={a} />
      </Phone>
      <Scrim />
      <Captions items={SCENES.assistente.captions} />
    </AbsoluteFill>
  );
};
