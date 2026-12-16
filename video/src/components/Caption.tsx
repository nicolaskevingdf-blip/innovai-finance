import React from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { C, display } from "../theme";
import { useLayout } from "../layout";
import type { Caption } from "../config";

/** Separa as palavras e marca as que estão entre *asteriscos* (aparecem em verde). */
export const parseWords = (text: string) =>
  text.split(/\s+/).filter(Boolean).map((w) => {
    const hl = w.startsWith("*") && w.lastIndexOf("*") > 0;
    return { word: hl ? w.replace(/\*/g, "") : w, hl };
  });

/** Frase que entra palavra por palavra, com mola suave. `from` = frame em que começa. */
export const AnimatedLine: React.FC<{ text: string; from: number; size: number; align?: "left" | "center"; color?: string; weight?: number; stagger?: number }> = ({ text, from, size, align = "center", color = C.white, weight = 800, stagger = 3 }) => {
  const frame = useCurrentFrame();
  const words = parseWords(text);
  return (
    <div style={{ fontFamily: display, fontWeight: weight, fontSize: size, lineHeight: 1.08, letterSpacing: "-0.025em", textAlign: align, color, display: "flex", flexWrap: "wrap", justifyContent: align === "center" ? "center" : "flex-start", columnGap: size * 0.26 }}>
      {words.map((w, i) => {
        const start = from + i * stagger;
        return (
          <span
            key={i}
            style={{
              display: "inline-block",
              color: w.hl ? C.lime : undefined,
              opacity: interpolate(frame, [start, start + 8], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
              translate: interpolate(frame, [start, start + 14], ["0px 34px", "0px 0px"], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.spring({ damping: 200 }) }),
            }}
          >
            {w.word}
          </span>
        );
      })}
    </div>
  );
};

/** Legendas de uma cena: mostra a legenda ativa no topo (vertical) ou à esquerda (horizontal). */
export const Captions: React.FC<{ items: Caption[] }> = ({ items }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const L = useLayout();
  return (
    <AbsoluteFill>
      <div style={{ position: "absolute", left: L.caption.left, top: L.caption.top, width: L.caption.width, height: L.caption.height, display: "flex", alignItems: "center", justifyContent: L.caption.align === "center" ? "center" : "flex-start" }}>
        {items.map((c, i) => {
          const from = Math.round(c.at * fps);
          const next = items[i + 1] ? Math.round(items[i + 1].at * fps) : Infinity;
          if (frame < from || frame >= next + 8) return null;
          return (
            <div key={i} style={{ position: "absolute", width: "100%", opacity: Number.isFinite(next) ? interpolate(frame, [next - 6, next], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 1 }}>
              <AnimatedLine text={c.text} from={from} size={L.caption.size} align={L.caption.align} />
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
