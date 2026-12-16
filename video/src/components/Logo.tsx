import React from "react";
import { Easing, interpolate, useCurrentFrame } from "remotion";
import { C, display } from "../theme";

const ease = { extrapolateLeft: "clamp" as const, extrapolateRight: "clamp" as const, easing: Easing.bezier(0.16, 1, 0.3, 1) };

/**
 * Logo Innovai (mesmo desenho de public/icons/icon.svg e src/components/logo.tsx do app):
 * monograma "N" branco com facetas verde-limão + "INNOVAI" com "AI" em verde + "FINANCE" espaçado.
 * As peças do monograma entram uma a uma a partir de `from`.
 */
export const Logo: React.FC<{ from?: number; size?: number; wordmark?: boolean }> = ({ from = 0, size = 150, wordmark = true }) => {
  const f = useCurrentFrame() - from;
  const pieces = [
    { d: "M9 13h12v38H9z", fill: C.white, at: 0 },
    { d: "M9 13h12l26 38H35z", fill: C.white, at: 4 },
    { d: "M35 26.5l12-7V51H35z", fill: C.white, at: 8 },
    { d: "M9 39l12 12H9z", fill: C.lime, at: 14 },
    { d: "M35 21.5l12-12v8l-12 9z", fill: C.lime, at: 17 },
  ];
  return (
    <div style={{ display: "flex", alignItems: "center", gap: size * 0.2 }}>
      <svg viewBox="0 0 64 64" width={size} height={size} style={{ overflow: "visible" }}>
        {pieces.map((p, i) => (
          <path
            key={i}
            d={p.d}
            fill={p.fill}
            style={{
              opacity: interpolate(f, [p.at, p.at + 8], [0, 1], ease),
              translate: interpolate(f, [p.at, p.at + 16], ["0px 10px", "0px 0px"], ease),
            }}
          />
        ))}
      </svg>
      {wordmark && (
        <div style={{ fontFamily: display, lineHeight: 1, opacity: interpolate(f, [16, 30], [0, 1], ease), translate: interpolate(f, [16, 34], ["-24px 0px", "0px 0px"], ease) }}>
          <div style={{ fontWeight: 700, letterSpacing: "0.06em", fontSize: size * 0.5, color: C.white }}>
            INNOV<span style={{ color: C.lime }}>AI</span>
          </div>
          <div style={{ fontWeight: 600, letterSpacing: "0.34em", fontSize: size * 0.16, color: C.muted, marginTop: size * 0.07 }}>FINANCE</div>
        </div>
      )}
    </div>
  );
};
