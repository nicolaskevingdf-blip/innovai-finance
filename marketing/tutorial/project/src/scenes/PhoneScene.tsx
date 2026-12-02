import React from "react";
import { AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { theme } from "../theme";
import { Area, Ring, shotOf } from "../components/Shot";
import { LEAD, Timed } from "../lib/timeline";

/** Captura real do celular dentro de um aparelho, com leve rotação 3D na entrada. */
export const PhoneScene: React.FC<{ b: Timed; area: Area }> = ({ b, area }) => {
  const f = useCurrentFrame(); const { fps } = useVideoConfig();
  const s = shotOf(b.v.s!);
  const scale = Math.min((area.h * 0.92) / (s.h + 36), (area.w * 0.8) / (s.w + 36));
  const k = spring({ frame: f, fps, config: theme.spring.soft });
  const exitK = interpolate(f, [b.dur, b.dur + 12], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const lead = Math.round(LEAD * fps), voF = Math.round(b.vo * fps);
  const hl = (b.v.hl ?? []).filter((x) => s.boxes[x]);
  const rotY = interpolate(k, [0, 1], [-28, -8]) + Math.sin(f / 40) * 1.5;
  return (
    <AbsoluteFill style={{ perspective: 2000, opacity: Math.min(k * 1.3, 1 - exitK) }}>
      <div style={{ position: "absolute", left: area.x + area.w / 2, top: area.y + area.h / 2, width: s.w + 36, height: s.h + 36,
        transform: `translate(-50%, -50%) scale(${scale}) translateY(${(1 - k) * 160}px) rotateY(${rotY}deg) rotateX(4deg)`,
        borderRadius: 64, background: "#050505", boxShadow: "0 0 0 2px #2a2a2a, 0 0 0 9px #111, 0 60px 140px -20px rgba(0,0,0,0.9), 0 0 80px rgba(166,255,0,0.08)", padding: 18, boxSizing: "border-box" }}>
        <div style={{ position: "relative", width: s.w, height: s.h, borderRadius: 48, overflow: "hidden" }}>
          <Img src={staticFile(s.file)} style={{ width: s.w, height: s.h, display: "block" }} />
          {hl.map((x, i) => <Ring key={x} box={s.boxes[x]} start={lead + 6 + Math.round((i * voF * 0.7) / hl.length)} active={f >= lead + 6 + Math.round((i * voF * 0.7) / hl.length) && (i === hl.length - 1 || f < lead + 6 + Math.round(((i + 1) * voF * 0.7) / hl.length))} />)}
          <div style={{ position: "absolute", top: 10, left: "50%", width: 120, height: 32, marginLeft: -60, borderRadius: 20, background: "#000" }} />
        </div>
      </div>
    </AbsoluteFill>
  );
};
