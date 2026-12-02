import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { theme } from "../theme";
/** Fundo vivo: preto oficial + brilhos verde-limão discretos que respiram. */
export const BgMesh: React.FC<{ intensity?: number; x?: number; y?: number }> = ({ intensity = 1, x = 0, y = 0 }) => {
  const f = useCurrentFrame();
  const d1 = Math.sin(f / 60) * 60, d2 = Math.cos(f / 75) * 50;
  return (
    <AbsoluteFill style={{ background: theme.colors.bg, overflow: "hidden" }}>
      <div style={{ position: "absolute", width: 1400, height: 1400, borderRadius: "50%", top: -700 + y, left: -400 + d1 + x, filter: "blur(80px)",
        background: `radial-gradient(circle, rgba(166,255,0,${0.13 * intensity}), transparent 60%)` }} />
      <div style={{ position: "absolute", width: 1100, height: 1100, borderRadius: "50%", bottom: -650 - y, right: -350 - d2 - x, filter: "blur(90px)",
        background: `radial-gradient(circle, rgba(255,255,255,${0.05 * intensity}), transparent 62%)` }} />
      <GridLines />
    </AbsoluteFill>
  );
};
const GridLines: React.FC = () => {
  const f = useCurrentFrame();
  return <AbsoluteFill style={{ backgroundImage: "linear-gradient(rgba(255,255,255,0.035) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.035) 1px, transparent 1px)",
    backgroundSize: "96px 96px", backgroundPosition: `0 ${f * 0.4}px`, maskImage: "radial-gradient(ellipse at center, black 20%, transparent 75%)", WebkitMaskImage: "radial-gradient(ellipse at center, black 20%, transparent 75%)" }} />;
};
export const Grain: React.FC<{ opacity?: number }> = ({ opacity = 0.06 }) => {
  const f = useCurrentFrame();
  const noise = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='220' height='220'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2'/%3E%3C/filter%3E%3Crect width='220' height='220' filter='url(%23n)' opacity='0.5'/%3E%3C/svg%3E")`;
  return <AbsoluteFill style={{ pointerEvents: "none", backgroundImage: noise, backgroundSize: "220px", backgroundPosition: `${(f * 7) % 220}px ${(f * 13) % 220}px`, opacity, mixBlendMode: "overlay" }} />;
};
export const Vignette: React.FC = () => <AbsoluteFill style={{ pointerEvents: "none", background: "radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,0.4) 100%)" }} />;
export const Finish: React.FC = () => (<><Vignette /><Grain /></>);
