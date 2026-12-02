import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { theme } from "../theme";
import { timed } from "../lib/captions.js";

/** Legenda sincronizada de um beat (coordenadas do palco). */
export const Captions: React.FC<{ text: string; vo: number; voFrom: number; maxChars: number; bottom: number; size: number; width: number }> = ({ text, vo, voFrom, maxChars, bottom, size, width }) => {
  const f = useCurrentFrame(); const { fps } = useVideoConfig();
  if (!text || !vo) return null;
  const t = (f - voFrom) / fps;
  const list = timed(text, vo, maxChars) as { text: string; start: number; end: number }[];
  const cur = list.find((c) => t >= c.start && t < c.end + (c === list[list.length - 1] ? 0.4 : 0));
  if (!cur) return null;
  const k = interpolate(t, [cur.start, cur.start + 0.12], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <div style={{ position: "absolute", left: "50%", bottom, transform: `translateX(-50%) translateY(${(1 - k) * 6}px)`, opacity: k, maxWidth: width, width: "max-content",
      background: "rgba(11,11,11,0.82)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 16, padding: `${size * 0.32}px ${size * 0.7}px`,
      fontFamily: theme.font.sans, fontWeight: 600, fontSize: size, lineHeight: 1.3, color: "#fff", textAlign: "center", backdropFilter: "blur(10px)" }}>
      {cur.text}
    </div>
  );
};
