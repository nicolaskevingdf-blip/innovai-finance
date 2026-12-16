import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { Backdrop, Scrim } from "../components/Backdrop";
import { Captions } from "../components/Caption";
import { Phone, Screen } from "../components/Phone";
import { Tap } from "../components/Tap";
import { SCENES } from "../config";
import { cameraAt, fade } from "../lib/camera";

/** Cena 6 — Troca para a empresa: seletor "Minhas finanças" → "Café Aroma" e Fluxo de caixa. */
export const Empresa: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = (x: number) => Math.round(x * fps);
  const tap = s(1.0);
  const toBiz = s(1.3);
  const toFluxo = s(3.0);
  const cam = cameraAt(frame, [
    { f: 0, s: 1.9, fx: 0.36, fy: 0.12 },
    { f: tap, s: 2.0, fx: 0.36, fy: 0.1 },
    { f: s(2.4), s: 1.9, fx: 0.4, fy: 0.14 },
    { f: toFluxo + 6, s: 1.15, fx: 0.5, fy: 0.45 },
    { f: s(6), s: 1.45, fx: 0.5, fy: 0.38 },
  ]);
  return (
    <AbsoluteFill>
      <Backdrop />
      <Phone camera={cam} enter={fade(frame, 0, 8)}>
        <Screen name="04-painel" />
        <Tap x={270} y={56} at={tap} />
        <Screen name="14-empresa-painel" opacity={fade(frame, toBiz, 8)} />
        <Screen name="15-empresa-fluxo" opacity={fade(frame, toFluxo, 10)} />
      </Phone>
      <Scrim />
      <Captions items={SCENES.empresa.captions} />
    </AbsoluteFill>
  );
};
