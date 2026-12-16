import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { AnimatedLine } from "../components/Caption";
import { SCENES } from "../config";
import { useLayout } from "../layout";
import { C, display } from "../theme";

/** Cena 1 — Gancho: fundo preto, texto palavra por palavra. */
export const Gancho: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const L = useLayout();
  const [a, b] = SCENES.gancho.lines;
  return (
    <AbsoluteFill style={{ background: C.bg, justifyContent: "center", alignItems: L.vertical ? "center" : "flex-start", padding: L.vertical ? "0 90px" : "0 180px" }}>
      <div style={{ display: "flex", flexDirection: "column", gap: L.hookSize * 0.55, maxWidth: L.vertical ? 900 : 1500, fontFamily: display }}>
        <div style={{ opacity: interpolate(frame, [1.55 * fps, 1.75 * fps], [1, 0.45], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) }}>
          <AnimatedLine text={a} from={2} size={L.hookSize * 0.78} weight={700} align={L.vertical ? "center" : "left"} stagger={4} />
        </div>
        <AnimatedLine text={b} from={Math.round(1.1 * fps)} size={L.hookSize} align={L.vertical ? "center" : "left"} stagger={4} />
      </div>
    </AbsoluteFill>
  );
};
