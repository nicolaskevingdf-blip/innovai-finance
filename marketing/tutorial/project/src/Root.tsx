import "./fonts";
import React from "react";
import { Composition } from "remotion";
import { TestIntro } from "./scenes/TestIntro";
import { FPS } from "./theme";
import { Program, ProgramProps, programLength } from "./Program";
import type { ScriptData } from "./lib/timeline";
import s_tut from "./data/tutorial.script.json"; import t_tut from "./data/tutorial.timing.json";
import s_60 from "./data/apresentacao-60s.script.json"; import t_60 from "./data/apresentacao-60s.timing.json";
import s_30 from "./data/apresentacao-30s.script.json"; import t_30 from "./data/apresentacao-30s.timing.json";
import s_15 from "./data/apresentacao-15s.script.json"; import t_15 from "./data/apresentacao-15s.timing.json";
import s_m1 from "./data/micro-como-lancar-nota-por-foto.script.json"; import t_m1 from "./data/micro-como-lancar-nota-por-foto.timing.json";
import s_m2 from "./data/micro-como-registrar-um-gasto.script.json"; import t_m2 from "./data/micro-como-registrar-um-gasto.timing.json";
import s_m3 from "./data/micro-entenda-o-saldo-disponivel.script.json"; import t_m3 from "./data/micro-entenda-o-saldo-disponivel.timing.json";
import s_m4 from "./data/micro-fatura-e-parcelas-do-cartao.script.json"; import t_m4 from "./data/micro-fatura-e-parcelas-do-cartao.timing.json";
import s_m5 from "./data/micro-contas-do-mes.script.json"; import t_m5 from "./data/micro-contas-do-mes.timing.json";

const S = (x: unknown) => x as ScriptData;
const CALM = "audio/music/trilha-tutorial.wav", PROMO = "audio/music/house-vibez.mp3";
// id da composição → propriedades (cada uma é renderizada em 16:9 e 9:16)
export const PROGRAMS: Record<string, ProgramProps> = {
  Tutorial: { name: "tutorial", script: S(s_tut), timing: t_tut, music: CALM, musicVol: 0.2 },
  Apresentacao60: { name: "apresentacao-60s", script: S(s_60), timing: t_60, music: PROMO, musicVol: 0.3, tail: 1.36, hud: false },
  Apresentacao30: { name: "apresentacao-30s", script: S(s_30), timing: t_30, music: PROMO, musicVol: 0.3, tail: 2.0, hud: false },
  Apresentacao15: { name: "apresentacao-15s", script: S(s_15), timing: t_15, music: PROMO, musicVol: 0.32, tail: 1.28, hud: false },
  MicroNota: { name: "micro-como-lancar-nota-por-foto", script: S(s_m1), timing: t_m1, music: CALM, musicVol: 0.2, hud: false },
  MicroGasto: { name: "micro-como-registrar-um-gasto", script: S(s_m2), timing: t_m2, music: CALM, musicVol: 0.2, hud: false },
  MicroSaldo: { name: "micro-entenda-o-saldo-disponivel", script: S(s_m3), timing: t_m3, music: CALM, musicVol: 0.2, hud: false },
  MicroCartao: { name: "micro-fatura-e-parcelas-do-cartao", script: S(s_m4), timing: t_m4, music: CALM, musicVol: 0.2, hud: false },
  MicroContasMes: { name: "micro-contas-do-mes", script: S(s_m5), timing: t_m5, music: CALM, musicVol: 0.2, hud: false },
};

export const Root: React.FC = () => (
  <>
    <Composition id="TestIntro" component={TestIntro} durationInFrames={150} fps={FPS} width={1920} height={1080} />
    {Object.entries(PROGRAMS).map(([id, p]) => (
      <React.Fragment key={id}>
        <Composition id={id} component={Program} defaultProps={p} durationInFrames={programLength(p)} fps={FPS} width={1920} height={1080} />
        <Composition id={id + "Vertical"} component={Program} defaultProps={p} durationInFrames={programLength(p)} fps={FPS} width={1080} height={1920} />
      </React.Fragment>
    ))}
  </>
);
