import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { Backdrop, Scrim } from "../components/Backdrop";
import { Captions } from "../components/Caption";
import { Box, Phone, Screen } from "../components/Phone";
import { Tap } from "../components/Tap";
import { SCENES } from "../config";
import { cameraAt, fade } from "../lib/camera";
import { C, body } from "../theme";

/** Cena 3 — Do texto ao lançamento: Inteligência → Escrever (digitação) → Revisar e confirmar → Lançar. */
export const Lancamento: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = (x: number) => Math.round(x * fps);
  const text = SCENES.lancamento.typed;

  const tapEscrever = s(0.5);
  const showWrite = s(0.8);
  const typeStart = s(1.0);
  const typeEnd = s(2.8);
  const showReview = s(3.2);
  const tapLancar = s(4.9);

  const typed = text.slice(0, Math.round(interpolate(frame, [typeStart, typeEnd], [0, text.length], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })));
  const caretOn = Math.floor(frame / 8) % 2 === 0 || frame < typeEnd;

  const cam = cameraAt(frame, [
    { f: 0, s: 1.15, fx: 0.5, fy: 0.5 },
    { f: tapEscrever, s: 1.3, fx: 0.45, fy: 0.5 },
    { f: typeStart, s: 1.65, fx: 0.42, fy: 0.68 },
    { f: typeEnd, s: 1.7, fx: 0.48, fy: 0.68 },
    { f: showReview, s: 1.25, fx: 0.5, fy: 0.62 },
    { f: s(4.3), s: 1.45, fx: 0.5, fy: 0.8 },
    { f: s(6), s: 1.5, fx: 0.5, fy: 0.82 },
  ]);
  const press = interpolate(frame, [tapLancar - 2, tapLancar + 3, tapLancar + 9], [1, 0.95, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <AbsoluteFill>
      <Backdrop />
      <Phone camera={cam} enter={fade(frame, 0, 8)}>
        <Screen name="10-inteligencia" />
        <Tap x={221} y={890} at={tapEscrever} />
        <Screen name="18-escrever-lancamento" opacity={fade(frame, showWrite, 6)} />
        {frame >= showWrite && frame < showReview + 8 && (
          <Box x={66} y={1098} w={534} h={104} style={{ background: "#282828", borderRadius: 20, opacity: fade(frame, showWrite, 6), overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "flex-end" }}>
            <div style={{ fontFamily: body, fontSize: 32, color: C.white, whiteSpace: "nowrap", paddingLeft: 28, paddingRight: 24, display: "flex", alignItems: "center", minWidth: "100%" }}>
              <span>{typed}</span>
              <span style={{ display: "inline-block", width: 3, height: 40, marginLeft: 3, background: C.lime, opacity: caretOn ? 1 : 0 }} />
            </div>
          </Box>
        )}
        <Screen name="19-revisao-lancamento" opacity={fade(frame, showReview, 8)} />
        {frame >= tapLancar - 3 && <Box x={60} y={1456} w={660} h={108} style={{ background: C.surface }} />}
        {frame >= tapLancar - 3 && (
          <Box x={60} y={1456} w={660} h={108} style={{ overflow: "hidden", borderRadius: 26, scale: String(press) }}>
            <div style={{ position: "absolute", left: -60, top: -1456 }}><Screen name="19-revisao-lancamento" /></div>
          </Box>
        )}
        <Tap x={390} y={1510} at={tapLancar} />
      </Phone>
      <Scrim />
      <Captions items={SCENES.lancamento.captions} />
    </AbsoluteFill>
  );
};
