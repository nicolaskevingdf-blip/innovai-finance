import React from "react";
import { interpolate, useCurrentFrame } from "remotion";
import { C } from "../theme";

/** Toque do dedo: um círculo que aparece e se expande no ponto (coordenadas da captura). */
export const Tap: React.FC<{ x: number; y: number; at: number }> = ({ x, y, at }) => {
  const f = useCurrentFrame() - at;
  if (f < -4 || f > 22) return null;
  const r = interpolate(f, [-4, 4, 22], [34, 46, 90], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const o = interpolate(f, [-4, 2, 10, 22], [0, 0.9, 0.6, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <>
      <div style={{ position: "absolute", left: x - r, top: y - r, width: r * 2, height: r * 2, borderRadius: "50%", border: `5px solid ${C.lime}`, opacity: o }} />
      <div style={{ position: "absolute", left: x - 30, top: y - 30, width: 60, height: 60, borderRadius: "50%", background: "rgba(255,255,255,0.85)", opacity: interpolate(f, [-4, 0, 8], [0, 0.7, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) }} />
    </>
  );
};
