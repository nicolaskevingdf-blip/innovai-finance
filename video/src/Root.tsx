import React from "react";
import { Composition, Folder, Still } from "remotion";
import { FPS, TOTAL_FRAMES } from "./config";
import { checkMusic, PreLancamento } from "./Video";
import { Capa } from "./Capa";

export const RemotionRoot: React.FC = () => (
  <Folder name="Innovai">
    <Composition id="PreLancamentoVertical" component={PreLancamento} durationInFrames={TOTAL_FRAMES} fps={FPS} width={1080} height={1920} defaultProps={{ hasMusic: false }} calculateMetadata={checkMusic} />
    <Composition id="PreLancamentoHorizontal" component={PreLancamento} durationInFrames={TOTAL_FRAMES} fps={FPS} width={1920} height={1080} defaultProps={{ hasMusic: false }} calculateMetadata={checkMusic} />
    <Still id="Capa" component={Capa} width={1080} height={1920} />
  </Folder>
);
