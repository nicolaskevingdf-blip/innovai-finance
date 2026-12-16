import React from "react";
import { AbsoluteFill } from "remotion";
import { C } from "../theme";
import { useLayout } from "../layout";

/** Fundo preto com um brilho verde bem leve atrás do celular. */
export const Backdrop: React.FC = () => {
  const L = useLayout();
  const cy = L.phone.top + L.phone.screenH / 2;
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <AbsoluteFill style={{ background: `radial-gradient(ellipse ${L.vertical ? "70% 38%" : "36% 62%"} at ${L.phone.cx}px ${cy}px, rgba(166,255,0,0.10), rgba(166,255,0,0) 70%)` }} />
    </AbsoluteFill>
  );
};

/** Faixa escura atrás das legendas, para o texto continuar legível quando o celular aproxima. */
export const Scrim: React.FC = () => {
  const L = useLayout();
  if (L.vertical) return <AbsoluteFill style={{ background: `linear-gradient(180deg, ${C.bg} 0px, ${C.bg} 540px, rgba(11,11,11,0) 700px)` }} />;
  return <AbsoluteFill style={{ background: `linear-gradient(90deg, ${C.bg} 0px, ${C.bg} 940px, rgba(11,11,11,0) 1080px)` }} />;
};
