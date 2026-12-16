import React from "react";
import { AbsoluteFill } from "remotion";
import { Backdrop } from "./components/Backdrop";
import { Logo } from "./components/Logo";
import { Box, Phone, Screen } from "./components/Phone";
import { C, body, display } from "./theme";

/** Capa 1080 × 1920: logo, saldo em destaque e o Painel no celular. */
export const Capa: React.FC = () => (
  <AbsoluteFill style={{ background: C.bg }}>
    <Backdrop />
    <Phone camera={{ s: 1, fx: 0.5, fy: 0.5 }} enter={1}>
      <Screen name="04-painel" />
      <Box x={34} y={322} w={712} h={164} style={{ borderRadius: 28, border: `5px solid ${C.lime}`, boxShadow: "0 0 40px rgba(166,255,0,0.35)" }} />
    </Phone>
    <AbsoluteFill style={{ background: `linear-gradient(180deg, ${C.bg} 0px, ${C.bg} 670px, rgba(11,11,11,0) 760px)` }} />
    <AbsoluteFill style={{ alignItems: "center", paddingTop: 205 }}>
      <Logo from={-60} size={110} />
      <div style={{ marginTop: 56, fontFamily: body, fontSize: 36, fontWeight: 500, color: C.muted }}>Saldo disponível estimado</div>
      <div style={{ fontFamily: display, fontWeight: 800, fontSize: 148, letterSpacing: "-0.035em", color: C.lime, lineHeight: 1.05 }}>R$ 11.202,21</div>
      <div style={{ marginTop: 14, fontFamily: display, fontWeight: 700, fontSize: 50, color: C.white, letterSpacing: "-0.02em" }}>Quanto você pode gastar?</div>
    </AbsoluteFill>
  </AbsoluteFill>
);
