import { Easing, interpolate } from "remotion";
import type { Camera } from "../components/Phone";

export type Key = Camera & { f: number };

/** Movimento de câmera suave entre pontos-chave (frame, zoom, foco x/y de 0 a 1). */
export const cameraAt = (frame: number, keys: Key[]): Camera => {
  const fs = keys.map((k) => k.f);
  const opts = { extrapolateLeft: "clamp" as const, extrapolateRight: "clamp" as const, easing: Easing.bezier(0.45, 0, 0.2, 1) };
  if (keys.length === 1) return keys[0];
  return {
    s: interpolate(frame, fs, keys.map((k) => k.s), opts),
    fx: interpolate(frame, fs, keys.map((k) => k.fx), opts),
    fy: interpolate(frame, fs, keys.map((k) => k.fy), opts),
  };
};

export const fade = (frame: number, from: number, len = 10) =>
  interpolate(frame, [from, from + len], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
