import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { Backdrop, Scrim } from "../components/Backdrop";
import { Captions } from "../components/Caption";
import { Box, Phone, Screen } from "../components/Phone";
import { SCENES } from "../config";
import { cameraAt, fade } from "../lib/camera";
import { C } from "../theme";

/** Cena 2 — Saldo disponível: Painel com zoom no "Saldo disponível estimado". */
export const Saldo: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const cam = cameraAt(frame, [
    { f: 0, s: 1, fx: 0.5, fy: 0.5 },
    { f: Math.round(0.6 * fps), s: 1, fx: 0.5, fy: 0.5 },
    { f: Math.round(2.4 * fps), s: 1.85, fx: 0.42, fy: 0.245 },
    { f: Math.round(5.5 * fps), s: 1.95, fx: 0.42, fy: 0.25 },
  ]);
  const ring = interpolate(frame, [2.2 * fps, 2.8 * fps], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <AbsoluteFill>
      <Backdrop />
      <Phone camera={cam} enter={fade(frame, 0, 14)}>
        <Screen name="04-painel" />
        <Box x={34} y={322} w={712} h={164} style={{ borderRadius: 28, border: `5px solid ${C.lime}`, opacity: ring, boxShadow: "0 0 40px rgba(166,255,0,0.35)", scale: String(1.04 - 0.04 * ring) }} />
      </Phone>
      <Scrim />
      <Captions items={SCENES.saldo.captions} />
    </AbsoluteFill>
  );
};
