import React from "react";
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Backdrop, Scrim } from "../components/Backdrop";
import { Captions } from "../components/Caption";
import { Box, Phone, Screen, SHOT_H, SHOT_W } from "../components/Phone";
import { Tap } from "../components/Tap";
import { SCENES } from "../config";
import { cameraAt, fade } from "../lib/camera";
import { C, body } from "../theme";

const clamp = { extrapolateLeft: "clamp" as const, extrapolateRight: "clamp" as const };

/** Cantos do visor da câmera. */
const Corner: React.FC<{ x: number; y: number; rot: number }> = ({ x, y, rot }) => (
  <div style={{ position: "absolute", left: x, top: y, width: 90, height: 90, borderLeft: `8px solid ${C.lime}`, borderTop: `8px solid ${C.lime}`, borderTopLeftRadius: 26, rotate: `${rot}deg` }} />
);

/** Cena — Foto do cupom: Fotografar documento → câmera → leitura → Revisar e confirmar → Lançar. */
export const Foto: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = (x: number) => Math.round(x * fps);
  const T = SCENES.foto.times;

  const tapFoto = s(T.tapFoto);
  const camOn = s(T.camera);
  const shutter = s(T.shutter);
  const review = s(T.review);
  const scroll = s(T.scroll);
  const tapLancar = s(T.tapLancar);

  const cam = cameraAt(frame, [
    { f: 0, s: 1.15, fx: 0.4, fy: 0.45 },
    { f: tapFoto, s: 1.45, fx: 0.32, fy: 0.44 },
    { f: camOn + 4, s: 1.0, fx: 0.5, fy: 0.5 },
    { f: shutter, s: 1.04, fx: 0.5, fy: 0.5 },
    { f: review + 6, s: 1.3, fx: 0.5, fy: 0.3 },
    { f: scroll - 4, s: 1.5, fx: 0.5, fy: 0.42 },
    { f: scroll + 8, s: 1.45, fx: 0.5, fy: 0.68 },
    { f: s(SCENES.foto.duration), s: 1.5, fx: 0.5, fy: 0.74 },
  ]);

  // câmera: entra, aproxima devagar, flash no disparo e sai quando a revisão aparece
  const camOpacity = frame < camOn ? 0 : fade(frame, camOn, 6) * (1 - fade(frame, review, 8));
  const push = interpolate(frame, [camOn, shutter], [1.12, 1.0], clamp);
  const flash = interpolate(frame, [shutter, shutter + 2, shutter + 12], [0, 0.95, 0], clamp);
  const reading = frame >= shutter + 4 && frame < review + 6;
  const press = interpolate(frame, [tapLancar - 2, tapLancar + 3, tapLancar + 9], [1, 0.95, 1], clamp);

  // Coordenadas do botão Lançar na captura 23-foto-lancar
  const L = { x: 66, y: 1352, w: 648, h: 96 };

  return (
    <AbsoluteFill>
      <Backdrop />
      <Phone camera={cam} enter={fade(frame, 0, 8)}>
        <Screen name="10-inteligencia" />
        <Tap x={224} y={741} at={tapFoto} />

        {frame >= camOn && (
          <AbsoluteFill style={{ width: SHOT_W, height: SHOT_H, opacity: camOpacity, background: "#2a2119", overflow: "hidden" }}>
            {/* foto 1600 × 2000; o cupom ocupa x 88–1510, y 148–1850 → escala 0,478 para caber na largura */}
            <Img src={staticFile("foto/cupom.jpg")} style={{ position: "absolute", width: 765, left: 8, top: 286, scale: String(push), transformOrigin: "390px 764px" }} />
            <Corner x={30} y={337} rot={0} />
            <Corner x={660} y={337} rot={90} />
            <Corner x={660} y={1101} rot={180} />
            <Corner x={30} y={1101} rot={270} />
            <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 260, background: "rgba(0,0,0,0.55)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <div style={{ width: 132, height: 132, borderRadius: "50%", border: "8px solid #fff", display: "flex", alignItems: "center", justifyContent: "center", scale: String(interpolate(frame, [shutter - 3, shutter, shutter + 6], [1, 0.86, 1], clamp)) }}>
                <div style={{ width: 100, height: 100, borderRadius: "50%", background: "#fff" }} />
              </div>
            </div>
            <div style={{ position: "absolute", inset: 0, background: "#fff", opacity: flash }} />
            {reading && (
              <div style={{ position: "absolute", left: 0, right: 0, top: 120, display: "flex", justifyContent: "center", opacity: fade(frame, shutter + 4, 6) }}>
                <div style={{ display: "flex", alignItems: "center", gap: 18, padding: "20px 34px", borderRadius: 999, background: "rgba(11,11,11,0.85)", fontFamily: body, fontSize: 34, fontWeight: 500, color: C.white }}>
                  <span style={{ width: 26, height: 26, borderRadius: "50%", border: `5px solid ${C.lime}`, borderTopColor: "transparent", rotate: `${frame * 18}deg` }} />
                  Lendo o cupom…
                </div>
              </div>
            )}
          </AbsoluteFill>
        )}

        <Screen name="22-foto-revisao" opacity={frame < review ? 0 : fade(frame, review, 8)} />
        {frame >= scroll && (
          <div style={{ position: "absolute", inset: 0, opacity: fade(frame, scroll, 6), translate: `0px ${interpolate(frame, [scroll, scroll + 10], [120, 0], clamp)}px` }}>
            <Screen name="23-foto-lancar" />
          </div>
        )}
        {frame >= tapLancar - 3 && <Box x={L.x - 6} y={L.y - 6} w={L.w + 12} h={L.h + 12} style={{ background: C.surface }} />}
        {frame >= tapLancar - 3 && (
          <Box x={L.x} y={L.y} w={L.w} h={L.h} style={{ overflow: "hidden", borderRadius: 24, scale: String(press) }}>
            <div style={{ position: "absolute", left: -L.x, top: -L.y }}><Screen name="23-foto-lancar" /></div>
          </Box>
        )}
        <Tap x={L.x + L.w / 2} y={L.y + L.h / 2} at={tapLancar} />
      </Phone>
      <Scrim />
      <Captions items={SCENES.foto.captions} />
    </AbsoluteFill>
  );
};
