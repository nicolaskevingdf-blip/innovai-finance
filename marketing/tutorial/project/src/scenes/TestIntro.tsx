import React from "react";
import { AbsoluteFill, Audio, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { theme } from "../theme";
import { BgMesh, Finish } from "../components/fx";
import { Mark, Wordmark } from "../components/brand";
const sfx = (n: string) => staticFile(`audio/sfx/${n}.mp3`);
/** Teste de 5 s: logo montado peça a peça, tipografia cinética, câmera e transição em máscara. */
export const TestIntro: React.FC = () => {
  const f = useCurrentFrame(); const { fps } = useVideoConfig();
  const cam = interpolate(f, [0, 150], [1.12, 1], { easing: theme.ease.camera, extrapolateRight: "clamp" });
  const rotY = interpolate(f, [0, 70], [-14, 0], { easing: theme.ease.camera, extrapolateRight: "clamp" });
  const wipe = interpolate(f, [78, 100], [0, 1.75], { easing: theme.ease.inOut, extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const logoOut = interpolate(f, [78, 92], [0, 1], { easing: theme.ease.in, extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const words = ["Entenda", "suas", "finanças."];
  return (
    <AbsoluteFill style={{ background: theme.colors.bg, fontFamily: theme.font.sans }}>
      <BgMesh />
      <AbsoluteFill style={{ perspective: 1400, alignItems: "center", justifyContent: "center" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 36, transform: `scale(${cam * (1 - logoOut * 0.12)}) rotateY(${rotY}deg)`, opacity: 1 - logoOut, filter: `blur(${logoOut * 10}px)` }}>
          <Mark size={190} delay={4} />
          <Wordmark size={96} delay={16} />
        </div>
      </AbsoluteFill>
      {/* transição: faixa verde-limão varre a tela e revela a frase */}
      <AbsoluteFill style={{ background: theme.colors.lime, clipPath: `polygon(${(wipe - 0.3) * 140}% 0, ${wipe * 140}% 0, ${(wipe - 0.15) * 140}% 100%, ${(wipe - 0.45) * 140}% 100%)` }} />
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
        <div style={{ display: "flex", gap: 28, fontFamily: theme.font.display, fontWeight: 700, fontSize: 104, letterSpacing: "-0.02em" }}>
          {words.map((w, i) => {
            const k = spring({ frame: f - 92 - i * 5, fps, config: theme.spring.snappy });
            return <span key={i} style={{ display: "inline-block", color: i === 2 ? theme.colors.lime : theme.colors.fg, opacity: k,
              transform: `translateY(${interpolate(k, [0, 1], [60, 0])}px) scale(${interpolate(k, [0, 1], [0.9, 1])})`, filter: `blur(${(1 - k) * 8}px)` }}>{w}</span>;
          })}
        </div>
      </AbsoluteFill>
      <Finish />
      <Audio src={staticFile("audio/music/trilha-drive-teste.wav")} volume={(fr) => interpolate(fr, [0, 15, 130, 150], [0, 0.35, 0.35, 0], { extrapolateRight: "clamp" })} />
      <Sequence from={2}><Audio src={sfx("air-woosh-quick")} volume={0.5} /></Sequence>
      <Sequence from={16}><Audio src={sfx("shimmer-sparkle-sweep")} volume={0.35} /></Sequence>
      <Sequence from={76}><Audio src={sfx("whoosh-fast")} volume={0.6} /></Sequence>
      <Sequence from={92}><Audio src={sfx("bass-hit-short")} volume={0.55} /></Sequence>
    </AbsoluteFill>
  );
};
