import React from "react";
import { AbsoluteFill, interpolate, Sequence, staticFile, useVideoConfig, type CalculateMetadataFunction } from "remotion";
import { Audio } from "@remotion/media";
import { MUSIC, ORDER, SCENES, sec, TOTAL_FRAMES, type SceneKey } from "./config";
import { Gancho } from "./scenes/Gancho";
import { Saldo } from "./scenes/Saldo";
import { Foto } from "./scenes/Foto";
import { Lancamento } from "./scenes/Lancamento";
import { Assistente } from "./scenes/Assistente";
import { Cartao } from "./scenes/Cartao";
import { Empresa } from "./scenes/Empresa";
import { Fechamento } from "./scenes/Fechamento";
import { C } from "./theme";

const COMPONENTS: Record<SceneKey, React.FC> = {
  gancho: Gancho, saldo: Saldo, foto: Foto, lancamento: Lancamento, assistente: Assistente, cartao: Cartao, empresa: Empresa, fechamento: Fechamento,
};

export type VideoProps = { hasMusic: boolean };

/** Confere se video/public/music.mp3 existe; se não existir, o vídeo sai sem som. */
export const checkMusic: CalculateMetadataFunction<VideoProps> = async () => {
  try {
    const res = await fetch(staticFile(MUSIC.file), { method: "HEAD" });
    return { durationInFrames: TOTAL_FRAMES, props: { hasMusic: res.ok } };
  } catch {
    return { durationInFrames: TOTAL_FRAMES, props: { hasMusic: false } };
  }
};

export const PreLancamento: React.FC<VideoProps> = ({ hasMusic }) => {
  const { fps, durationInFrames } = useVideoConfig();
  let from = 0;
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      {ORDER.map((key) => {
        const Scene = COMPONENTS[key];
        const len = sec(SCENES[key].duration);
        const seq = (
          <Sequence key={key} name={key} from={from} durationInFrames={len} premountFor={fps}>
            <Scene />
          </Sequence>
        );
        from += len;
        return seq;
      })}
      {hasMusic && (
        <Audio
          src={staticFile(MUSIC.file)}
          volume={(f) => MUSIC.volume * interpolate(f, [0, MUSIC.fadeInSec * fps, durationInFrames - MUSIC.fadeOutSec * fps, durationInFrames], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })}
        />
      )}
    </AbsoluteFill>
  );
};
