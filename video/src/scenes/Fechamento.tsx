import React from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { AnimatedLine, parseWords } from "../components/Caption";
import { Logo } from "../components/Logo";
import { SCENES } from "../config";
import { useLayout } from "../layout";
import { C, body, display } from "../theme";

const clamp = { extrapolateLeft: "clamp" as const, extrapolateRight: "clamp" as const };

/** Cena 7 — Fechamento: logo animado, frase da marca e chamada para o Plano Fundador. */
export const Fechamento: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const L = useLayout();
  const { tagline, cta } = SCENES.fechamento;
  const s = (x: number) => Math.round(x * fps);
  const ctaFrom = (i: number) => s(cta[i].at);
  const ctaFrom0 = ctaFrom(0);
  const move = interpolate(frame, [ctaFrom0 - s(0.8), ctaFrom0 - s(0.2)], [0, 1], { ...clamp, easing: Easing.bezier(0.45, 0, 0.2, 1) });
  const item = (i: number) => ({
    opacity: interpolate(frame, [ctaFrom(i), ctaFrom(i) + 8], [0, 1], clamp),
    translate: interpolate(frame, [ctaFrom(i), ctaFrom(i) + 14], ["0px 26px", "0px 0px"], { ...clamp, easing: Easing.spring({ damping: 200 }) }),
  });
  const hl = (t: string) => parseWords(t).map((w, i) => <span key={i} style={{ color: w.hl ? C.lime : undefined }}>{w.word} </span>);

  const V = L.vertical;
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 60% 40% at 50% 45%, rgba(166,255,0,0.09), rgba(166,255,0,0) 70%)" }} />
      {/* bloco 1: logo + frase; sobe e diminui quando entra a chamada */}
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", translate: `0px ${interpolate(move, [0, 1], [0, V ? -470 : -300])}px`, scale: String(interpolate(move, [0, 1], [1, V ? 0.78 : 0.7])) }}>
        <Logo from={4} size={V ? 170 : 150} />
        <div style={{ marginTop: V ? 70 : 50, maxWidth: V ? 880 : 1300 }}>
          <AnimatedLine text={tagline} from={s(1.2)} size={V ? 78 : 76} stagger={3} />
        </div>
      </AbsoluteFill>
      {/* bloco 2: chamada */}
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", paddingTop: V ? 360 : 330, fontFamily: display, textAlign: "center", gap: V ? 26 : 18 }}>
        <div style={{ ...item(0), fontSize: V ? 52 : 44, fontWeight: 700, color: C.muted }}>{hl(cta[0].text)}</div>
        <div style={{ ...item(1), fontSize: V ? 72 : 64, fontWeight: 800, color: C.white, letterSpacing: "-0.02em" }}>{hl(cta[1].text)}</div>
        <div style={{ ...item(2), fontFamily: body, fontSize: V ? 44 : 38, fontWeight: 500, color: C.white, maxWidth: V ? 820 : 1200, lineHeight: 1.25 }}>{hl(cta[2].text)}</div>
        <div style={{ ...item(3), marginTop: V ? 24 : 12, fontSize: V ? 46 : 40, fontWeight: 700, color: C.bg, background: C.lime, padding: V ? "18px 40px" : "14px 34px", borderRadius: 999 }}>{hl(cta[3].text)}</div>
        <div style={{ ...item(4), marginTop: V ? 18 : 10, fontFamily: body, fontSize: V ? 44 : 38, fontWeight: 600, color: C.white, letterSpacing: "0.01em" }}>{hl(cta[4].text)}</div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
