import React from "react";
import { AbsoluteFill, Audio, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { theme } from "../theme";
import { Area, Cam, Cursor, Label, Ring, World, boxesOf, camFor, mixCam, shotOf, toScreen } from "../components/Shot";
import { LEAD, Timed } from "../lib/timeline";

const sfx = (n: string) => staticFile(`audio/sfx/${n}.mp3`);

/** Câmera e captura com que o beat TERMINA (para emendar o próximo sem corte). */
export function endState(b: Timed, area: Area): { shot: string; cam: Cam } | null {
  const v = b.v;
  if (v.k !== "shot" || !v.then && !v.s) return null;
  if (v.then) return { shot: v.then, cam: camFor(v.then, v.f2 ?? (v.hl2?.length ? v.hl2 : null), area) };
  if (v.pan) return { shot: v.s!, cam: camFor(v.s!, v.pan, area, v.z ?? 1) };
  return { shot: v.s!, cam: camFor(v.s!, v.f, area, v.z ?? 1) };
}

export const ShotScene: React.FC<{ b: Timed; area: Area; compact?: boolean }> = ({ b, area, compact }) => {
  const f = useCurrentFrame(); const { fps } = useVideoConfig();
  const v = b.v; const key = v.s!;
  const lead = Math.round(LEAD * fps), voF = Math.round(b.vo * fps);
  const target = camFor(key, v.f, area, v.z ?? 1);
  // continuidade: mesma captura no beat anterior → a câmera desliza a partir de onde parou
  const prevEnd = b.prev ? endState(b.prev, area) : null;
  const continuous = !!prevEnd && prevEnd.shot === key;
  const startCam = continuous ? prevEnd!.cam : { ...target, s: target.s * 0.93 };
  const camIn = interpolate(f, [0, continuous ? 26 : 22], [0, 1], { easing: theme.ease.camera, extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  let cam = mixCam(startCam, target, camIn);
  if (v.pan) {
    const p = interpolate(f, [lead + voF * 0.45, lead + voF * 0.85], [0, 1], { easing: theme.ease.inOut, extrapolateLeft: "clamp", extrapolateRight: "clamp" });
    cam = mixCam(cam, camFor(key, v.pan, area, v.z ?? 1), p);
  }
  // "then": troca para a captura seguinte (ex.: depois do clique)
  const hasCur = !!v.cur && !!shotOf(key).boxes[v.cur];
  const curStart = lead + Math.round(voF * 0.25), curDur = 20, clickAt = curStart + curDur + 4;
  const thenAt = v.then ? (v.click && hasCur ? clickAt + 10 : lead + Math.round(voF * 0.5)) : Infinity;
  const thenK = Number.isFinite(thenAt) ? interpolate(f, [thenAt, thenAt + 14], [0, 1], { easing: theme.ease.inOut, extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 0;
  const thenCamT = v.then ? camFor(v.then, v.f2 ?? (v.hl2?.length ? v.hl2 : null), area) : null;
  // realces distribuídos ao longo da fala
  const hl = (v.hl ?? []).filter((k) => shotOf(key).boxes[k]);
  const hlStart = (i: number) => lead + Math.round(4 + (i * (v.then ? Math.min(voF * 0.5, thenAt - lead) : voF * 0.78)) / Math.max(1, hl.length));
  const activeIdx = hl.reduce((a, _, i) => (f >= hlStart(i) ? i : a), -1);
  const hl2 = (v.hl2 ?? []).filter((k) => v.then && shotOf(v.then).boxes[k]);
  // entrada / saída
  const enterK = continuous ? 1 : interpolate(f, [0, 16], [0, 1], { easing: theme.ease.out, extrapolateRight: "clamp" });
  const exitK = interpolate(f, [b.dur, b.dur + 12], [0, 1], { easing: theme.ease.in, extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const nextSame = b.next && b.next.v.k === "shot" && b.next.v.s === (v.then ?? key);
  const fade = nextSame ? 1 : 1 - exitK;
  const curBox = hasCur ? boxesOf(key, v.cur!) : null;
  const curTo = curBox ? toScreen(cam, area, { x: curBox.x + curBox.w * 0.5, y: curBox.y + curBox.h * 0.55 }) : null;
  const lbBox = v.lb ? boxesOf(key, hl[0] ?? v.f as string) : null;
  return (
    <AbsoluteFill style={{ opacity: Math.min(enterK, fade) }}>
      <AbsoluteFill style={{ opacity: 1 - thenK, transform: `scale(${1 + thenK * 0.03})`, filter: thenK > 0 ? `blur(${thenK * 6}px)` : undefined }}>
        <World shotKey={key} cam={cam} area={area} tilt={continuous ? 0 : interpolate(enterK, [0, 1], [4, 0])}>
          {hl.map((k, i) => <Ring key={k} box={boxesOf(key, k)!} start={hlStart(i)} active={i === activeIdx} spot={hl.length <= 2 && !compact} />)}
        </World>
        {lbBox && v.lb && <Label text={v.lb} start={lead + 10} at={(() => { const p = toScreen(cam, area, { x: lbBox.x, y: lbBox.y }); return { x: Math.max(area.x + 20, p.x), y: Math.max(area.y + 10, p.y - 70) }; })()} />}
        {curTo && <Cursor from={{ x: area.x + area.w * 0.92, y: area.y + area.h * 1.05 }} to={curTo} start={curStart} dur={curDur} clickAt={v.click ? clickAt : undefined} />}
      </AbsoluteFill>
      {v.then && thenCamT && f >= thenAt && (
        <AbsoluteFill style={{ opacity: thenK, transform: `scale(${1.03 - thenK * 0.03})` }}>
          <World shotKey={v.then} cam={mixCam({ ...thenCamT, s: thenCamT.s * 0.96 }, thenCamT, thenK)} area={area}>
            {hl2.map((k, i) => <Ring key={k} box={boxesOf(v.then!, k)!} start={thenAt + 14 + i * 10} active spot={!compact} />)}
          </World>
        </AbsoluteFill>
      )}
      {v.click && hasCur && <Sequence from={clickAt - 1} durationInFrames={20}><Audio src={sfx("ui-click-tone")} volume={0.35} /></Sequence>}
      {v.then && Number.isFinite(thenAt) && <Sequence from={thenAt} durationInFrames={30}><Audio src={sfx("sweep-fast-small")} volume={0.18} /></Sequence>}
      {hl.map((k, i) => <Sequence key={k} from={hlStart(i)} durationInFrames={20}><Audio src={sfx("ui-option-select")} volume={0.07} /></Sequence>)}
      {!continuous && <Sequence from={0} durationInFrames={30}><Audio src={sfx("air-woosh-quick")} volume={0.12} /></Sequence>}
    </AbsoluteFill>
  );
};
