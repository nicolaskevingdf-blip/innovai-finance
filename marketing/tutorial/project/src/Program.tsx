import React from "react";
import { AbsoluteFill, Audio, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { theme } from "./theme";
import { BgMesh, Finish } from "./components/fx";
import { Captions } from "./components/Captions";
import { Area } from "./components/Shot";
import { ShotScene } from "./scenes/ShotScene";
import { PhoneScene } from "./scenes/PhoneScene";
import { Brand, ChapterCard, Disclaimer, Outro, Pillars, Problem, Recap, Scan, Snap } from "./scenes/Motion";
import { OVER, ScriptData, Timed, buildTimeline } from "./lib/timeline";

export type ProgramProps = { name: string; script: ScriptData; timing: Record<string, number>; captions?: boolean; music?: string; musicVol?: number; hud?: boolean; tail?: number };

export function programLength(p: ProgramProps) { return buildTimeline(p.script, p.timing, { tail: p.tail }).total; }

const Custom: React.FC<{ b: Timed }> = ({ b }) => {
  const c = b.v.c; const dur = b.dur;
  if (c === "Problem") return <Problem phase={b.v.phase ?? 0} dur={dur} />;
  if (c === "Brand") return <Brand dur={dur} />;
  if (c === "Pillars") return <Pillars dur={dur} />;
  if (c === "Disclaimer") return <Disclaimer dur={dur} />;
  if (c === "Snap") return <Snap dur={dur} />;
  if (c === "Scan") return <Scan dur={dur} />;
  if (c === "Recap") return <Recap dur={dur} />;
  if (c === "Outro") return <Outro dur={dur} short={b.v.phase === 1} />;
  return null;
};

export const Program: React.FC<ProgramProps> = (props) => {
  const { width, height, fps } = useVideoConfig();
  const f = useCurrentFrame();
  const portrait = height > width;
  const { beats, total } = buildTimeline(props.script, props.timing, { tail: props.tail });
  const area: Area = portrait ? { x: 30, y: 230, w: width - 60, h: 1160 } : { x: 60, y: 76, w: width - 120, h: height - 76 - 150 };
  const cur = beats.find((b) => f >= b.from && f < b.from + b.dur) ?? beats[beats.length - 1];
  const chapter = props.script.chapters[cur.ch];
  const showHud = props.hud !== false && cur.ch > 0 && cur.ch < props.script.chapters.length - 1 && cur.v.k !== "chapter";
  // música: abaixa durante a narração
  const speaking = (fr: number) => beats.some((b) => b.vo > 0 && fr >= b.voFrom - 6 && fr < b.voFrom + b.vo * fps + 4);
  const mv = props.musicVol ?? 0.2;
  return (
    <AbsoluteFill style={{ background: theme.colors.bg }}>
      <BgMesh intensity={0.8} />
      {beats.map((b) => {
        const nextSame = b.next && b.next.v.k === "shot" && b.v.k === "shot" && b.next.v.s === (b.v.then ?? b.v.s);
        return (
          <Sequence key={b.id} from={b.from} durationInFrames={b.dur + (nextSame ? 0 : OVER)} premountFor={10}>
            {b.v.k === "chapter" && <ChapterCard n={b.v.n!} t={b.v.t!} s={b.v.s ?? ""} dur={b.dur} />}
            {b.v.k === "shot" && <ShotScene b={b} area={area} compact={portrait} />}
            {b.v.k === "phone" && <PhoneScene b={b} area={area} />}
            {b.v.k === "custom" && <Custom b={b} />}
          </Sequence>
        );
      })}
      {beats.filter((b) => b.vo > 0).map((b) => (
        <Sequence key={"vo-" + b.id} from={b.voFrom} durationInFrames={Math.ceil(b.vo * fps) + 2}>
          <Audio src={staticFile(`audio/vo/${props.name}/${b.id}.wav`)} volume={1} />
        </Sequence>
      ))}
      {props.captions !== false && beats.map((b) => (
        <Sequence key={"cc-" + b.id} from={b.from} durationInFrames={b.dur}>
          <Captions text={b.text} vo={b.vo} voFrom={b.voFrom - b.from} maxChars={portrait ? 34 : 64} bottom={portrait ? 360 : 34} size={portrait ? 46 : 38} width={portrait ? 980 : 1500} />
        </Sequence>
      ))}
      {showHud && (
        <div style={{ position: "absolute", left: portrait ? 40 : 60, top: portrait ? 110 : 18, display: "flex", alignItems: "center", gap: 12, fontFamily: theme.font.display, fontWeight: 600, fontSize: portrait ? 30 : 22, color: theme.colors.muted }}>
          <span style={{ background: theme.colors.lime, color: theme.colors.limeInk, borderRadius: 999, padding: "4px 12px", fontWeight: 800 }}>{String(cur.ch).padStart(2, "0")}</span>
          <span style={{ color: theme.colors.fg }}>{chapter[0]}</span>
        </div>
      )}
      {props.hud !== false && <div style={{ position: "absolute", left: 0, bottom: 0, height: 5, width: `${(f / total) * 100}%`, background: theme.colors.lime, opacity: 0.85 }} />}
      {props.music && <Audio src={staticFile(props.music)} volume={(fr) => interpolate(fr, [0, 20, total - 60, total], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) * (speaking(fr) ? mv * 0.38 : mv)} />}
      <Finish />
    </AbsoluteFill>
  );
};
