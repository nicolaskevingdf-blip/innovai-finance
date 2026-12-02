import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { theme } from "../theme";
// Monograma "N" — mesmo desenho usado pelo app (src/components/logo.tsx). Não redesenhado.
const PIECES = [
  { d: "M9 13h12v38H9z", fill: "#FFFFFF", from: [-26, 0] },
  { d: "M9 13h12l26 38H35z", fill: "#FFFFFF", from: [0, -30] },
  { d: "M35 26.5l12-7V51H35z", fill: "#FFFFFF", from: [26, 0] },
  { d: "M9 39l12 12H9z", fill: "#A6FF00", from: [-18, 22] },
  { d: "M35 21.5l12-12v8l-12 9z", fill: "#A6FF00", from: [18, -22] },
];
export const Mark: React.FC<{ size: number; delay?: number; build?: boolean }> = ({ size, delay = 0, build = true }) => {
  const frame = useCurrentFrame(); const { fps } = useVideoConfig();
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} style={{ overflow: "visible" }}>
      {PIECES.map((p, i) => {
        const k = build ? spring({ frame: frame - delay - i * 3, fps, config: theme.spring.snappy }) : 1;
        const [fx, fy] = p.from;
        return <path key={i} d={p.d} fill={p.fill} opacity={Math.min(1, k * 1.4)}
          transform={`translate(${fx * (1 - k)} ${fy * (1 - k)})`} />;
      })}
    </svg>
  );
};
export const Wordmark: React.FC<{ size: number; delay?: number; product?: boolean }> = ({ size, delay = 0, product = true }) => {
  const frame = useCurrentFrame(); const { fps } = useVideoConfig();
  const letters = "INNOVAI".split("");
  const sub = spring({ frame: frame - delay - 14, fps, config: theme.spring.smooth });
  return (
    <div style={{ display: "flex", flexDirection: "column", lineHeight: 1 }}>
      <div style={{ fontFamily: theme.font.display, fontWeight: 600, fontSize: size, letterSpacing: "0.06em", display: "flex" }}>
        {letters.map((l, i) => {
          const k = spring({ frame: frame - delay - i * 2, fps, config: theme.spring.snappy });
          return <span key={i} style={{ display: "inline-block", color: i >= 5 ? theme.colors.lime : theme.colors.fg, opacity: k,
            transform: `translateY(${interpolate(k, [0, 1], [size * 0.5, 0])}px)`, filter: `blur(${(1 - k) * 6}px)` }}>{l}</span>;
        })}
      </div>
      {product && <div style={{ marginTop: size * 0.22, fontFamily: theme.font.display, fontWeight: 500, fontSize: size * 0.34, letterSpacing: "0.42em",
        color: theme.colors.muted, opacity: sub, transform: `translateY(${interpolate(sub, [0, 1], [10, 0])}px)` }}>FINANCE</div>}
    </div>
  );
};
