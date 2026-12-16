import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { Backdrop, Scrim } from "../components/Backdrop";
import { Captions } from "../components/Caption";
import { Phone, Screen } from "../components/Phone";
import { SCENES } from "../config";
import { cameraAt, fade } from "../lib/camera";

/** Cena 5 — Cartão sob controle: limite, comprometido, parcelas e fatura. */
export const Cartao: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = (x: number) => Math.round(x * fps);
  const cam = cameraAt(frame, [
    { f: 0, s: 1.05, fx: 0.5, fy: 0.45 },
    { f: s(1.6), s: 1.6, fx: 0.48, fy: 0.36 },
    { f: s(3.0), s: 1.6, fx: 0.48, fy: 0.38 },
    { f: s(4.4), s: 1.55, fx: 0.48, fy: 0.62 },
    { f: s(5), s: 1.55, fx: 0.48, fy: 0.63 },
  ]);
  return (
    <AbsoluteFill>
      <Backdrop />
      <Phone camera={cam} enter={fade(frame, 0, 8)}>
        <Screen name="07-cartoes" />
      </Phone>
      <Scrim />
      <Captions items={SCENES.cartao.captions} />
    </AbsoluteFill>
  );
};
