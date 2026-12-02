import React from "react";
import { AbsoluteFill, Audio, Img, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Brain, Building2, CalendarClock, Camera, ChartColumn, CreditCard, FileText, Flag, LayoutDashboard, List, Receipt, ShieldCheck, Tags, UserPlus, Wallet, Settings, Sparkles, CircleHelp } from "lucide-react";
import { theme } from "../theme";
import { Mark, Wordmark } from "../components/brand";

const C = theme.colors;
const sfx = (n: string) => staticFile(`audio/sfx/${n}.mp3`);
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const useK = (delay: number, cfg: keyof typeof theme.spring = "snappy") => { const f = useCurrentFrame(); const { fps } = useVideoConfig(); return spring({ frame: f - delay, fps, config: theme.spring[cfg] }); };
const useExit = (dur: number) => { const f = useCurrentFrame(); return interpolate(f, [dur - 2, dur + 10], [0, 1], { easing: theme.ease.in, ...clamp }); };
const portrait = () => { const { width, height } = useVideoConfig(); return height > width; };

/** Texto que entra palavra por palavra (sobe + desfoca → nítido). */
export const Words: React.FC<{ text: string; delay?: number; per?: number; size: number; weight?: number; color?: string; hi?: string[]; center?: boolean; maxW?: number }> = ({ text, delay = 0, per = 3, size, weight = 700, color = C.fg, hi = [], center, maxW }) => {
  const f = useCurrentFrame(); const { fps } = useVideoConfig();
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: `0 ${size * 0.26}px`, justifyContent: center ? "center" : "flex-start", maxWidth: maxW, fontFamily: theme.font.display, fontWeight: weight, fontSize: size, lineHeight: 1.12, letterSpacing: "-0.02em" }}>
      {text.split(" ").map((w, i) => {
        const k = spring({ frame: f - delay - i * per, fps, config: theme.spring.snappy });
        return <span key={i} style={{ display: "inline-block", color: hi.some((h) => w.toLowerCase().includes(h)) ? C.lime : color, opacity: k, transform: `translateY(${(1 - k) * size * 0.45}px)`, filter: `blur(${(1 - k) * 8}px)` }}>{w}</span>;
      })}
    </div>
  );
};

/** Cartela de capítulo: número gigante vazado + título. */
export const ChapterCard: React.FC<{ n: string; t: string; s: string; dur: number }> = ({ n, t, s, dur }) => {
  const f = useCurrentFrame(); const p = portrait();
  const k = useK(0, "soft"); const exit = useExit(dur);
  const bar = interpolate(f, [4, 30], [0, 1], { easing: theme.ease.out, ...clamp });
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", opacity: 1 - exit, transform: `scale(${1 + exit * 0.06})` }}>
      <div style={{ position: "absolute", fontFamily: theme.font.display, fontWeight: 800, fontSize: p ? 620 : 560, color: "transparent", WebkitTextStroke: "2px rgba(166,255,0,0.14)", letterSpacing: "-0.05em",
        transform: `translateX(${interpolate(f, [0, dur], [40, -40])}px) scale(${0.9 + k * 0.1})`, opacity: k }}>{n}</div>
      <div style={{ display: "flex", flexDirection: "column", alignItems: p ? "center" : "flex-start", gap: 22, width: p ? 900 : 1300 }}>
        <div style={{ fontFamily: theme.font.display, fontWeight: 600, fontSize: 30, letterSpacing: "0.32em", color: C.lime, opacity: useK(4) }}>{n ? `CAPÍTULO ${n}` : "TUTORIAL RÁPIDO"}</div>
        <div style={{ height: 4, width: 220 * bar, background: C.lime, borderRadius: 4 }} />
        <Words text={t} delay={6} size={p ? 104 : 118} center={p} />
        {s && <div style={{ opacity: useK(16, "smooth"), transform: `translateY(${(1 - useK(16, "smooth")) * 20}px)`, fontFamily: theme.font.sans, fontSize: p ? 40 : 38, color: C.muted, textAlign: p ? "center" : "left" }}>{s}</div>}
      </div>
      <Sequence from={0} durationInFrames={40}><Audio src={sfx("whoosh-fast")} volume={0.32} /></Sequence>
      <Sequence from={6} durationInFrames={40}><Audio src={sfx("bass-hit-short")} volume={0.22} /></Sequence>
    </AbsoluteFill>
  );
};

/** Abertura: a bagunça financeira (fase 0) e a dúvida (fase 1). */
export const Problem: React.FC<{ phase: number; dur: number }> = ({ phase, dur }) => {
  const f = useCurrentFrame(); const { width, height } = useVideoConfig(); const p = portrait();
  const items = [
    { icon: Receipt, t: "Nota do mercado", v: "R$ 148,90", x: 0.16, y: 0.24, r: -9 }, { icon: CreditCard, t: "Parcela 3 de 10", v: "R$ 349,90", x: 0.72, y: 0.2, r: 7 },
    { icon: CalendarClock, t: "Vence amanhã", v: "Conta de energia", x: 0.82, y: 0.64, r: -5 }, { icon: FileText, t: "Boleto", v: "Condomínio", x: 0.2, y: 0.7, r: 6 },
    { icon: Wallet, t: "Saldo no app do banco", v: "R$ 4.???", x: 0.5, y: 0.12, r: 3 }, { icon: CreditCard, t: "Fatura do cartão", v: "Fecha dia 5", x: 0.45, y: 0.82, r: -4 },
    { icon: Receipt, t: "Pix enviado", v: "R$ 350,00", x: 0.06, y: 0.48, r: 10 }, { icon: List, t: "Planilha", v: "desatualizada", x: 0.9, y: 0.42, r: -10 },
  ];
  const blur = phase === 1 ? interpolate(f, [0, 20], [0, 9], clamp) : 0;
  const exit = useExit(dur);
  return (
    <AbsoluteFill style={{ opacity: 1 - (phase === 1 ? exit : 0) }}>
      <AbsoluteFill style={{ filter: `blur(${blur}px)`, opacity: phase === 1 ? 0.5 : 1 }}>
        {items.map((it, i) => {
          const k = phase === 0 ? spring({ frame: f - 4 - i * 5, fps: 30, config: theme.spring.bouncy }) : 1;
          const drift = Math.sin((f + (phase ? 200 : 0) + i * 40) / 38) * 14;
          const Icon = it.icon;
          const x = (p ? 0.08 + it.x * 0.84 : it.x) * width, y = (p ? 0.1 + it.y * 0.8 : it.y) * height;
          return (
            <div key={i} style={{ position: "absolute", left: x, top: y + drift, transform: `translate(-50%,-50%) rotate(${it.r + drift * 0.15}deg) scale(${k * (p ? 1.25 : 1.45)})`, opacity: k,
              background: C.surface, border: `1px solid ${C.lineStrong}`, borderRadius: 22, padding: "22px 28px", display: "flex", gap: 18, alignItems: "center", boxShadow: "0 30px 60px rgba(0,0,0,0.55)" }}>
              <div style={{ width: 54, height: 54, borderRadius: 16, background: "rgba(166,255,0,0.1)", display: "grid", placeItems: "center" }}><Icon color={C.lime} size={28} /></div>
              <div style={{ fontFamily: theme.font.sans }}><div style={{ fontSize: 22, color: C.muted }}>{it.t}</div><div style={{ fontSize: 30, fontWeight: 700, color: C.fg }}>{it.v}</div></div>
            </div>
          );
        })}
      </AbsoluteFill>
      {phase === 1 && (
        <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", padding: 80 }}>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 26 }}>
            <CircleHelp size={90} color={C.lime} style={{ opacity: useK(4), transform: `scale(${useK(4, "bouncy")}) rotate(${Math.sin(f / 12) * 6}deg)` }} />
            <Words text="Quanto eu realmente posso gastar?" delay={10} per={4} size={p ? 92 : 104} hi={["realmente"]} center maxW={p ? 900 : 1500} />
          </div>
        </AbsoluteFill>
      )}
      {phase === 0 && items.map((_, i) => i % 2 === 0 && <Sequence key={i} from={4 + i * 5} durationInFrames={20}><Audio src={sfx("ui-message-pop")} volume={0.12} /></Sequence>)}
    </AbsoluteFill>
  );
};

/** Marca: monograma montado + tipografia + frase-conceito. */
export const Brand: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame(); const p = portrait();
  const cam = interpolate(f, [0, dur], [1.08, 1], { easing: theme.ease.camera });
  const exit = useExit(dur);
  const glow = interpolate(f, [0, 30], [0, 1], clamp);
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", opacity: 1 - exit }}>
      <div style={{ position: "absolute", width: 900, height: 900, borderRadius: "50%", background: "radial-gradient(circle, rgba(166,255,0,0.16), transparent 60%)", opacity: glow, transform: `scale(${0.8 + glow * 0.3})` }} />
      <div style={{ display: "flex", flexDirection: p ? "column" : "row", alignItems: "center", gap: p ? 40 : 44, transform: `scale(${cam})` }}>
        <Mark size={p ? 260 : 220} delay={2} />
        <div style={{ transform: p ? "scale(1.25)" : undefined }}><Wordmark size={110} delay={12} /></div>
      </div>
      <div style={{ position: "absolute", bottom: p ? "26%" : "17%", fontFamily: theme.font.display, fontWeight: 600, fontSize: p ? 42 : 40, color: C.muted, letterSpacing: "0.02em", opacity: useK(34, "smooth") }}>
        Entenda suas finanças. <span style={{ color: C.fg }}>Tenha clareza sobre seu dinheiro.</span>
      </div>
      <Sequence from={0} durationInFrames={60}><Audio src={sfx("impact-deep-whoosh")} volume={0.35} /></Sequence>
      <Sequence from={12} durationInFrames={90}><Audio src={sfx("shimmer-sparkle-sweep")} volume={0.25} /></Sequence>
    </AbsoluteFill>
  );
};

/** Três pilares: pessoal, empresa e inteligência — em ambientes separados. */
export const Pillars: React.FC<{ dur: number }> = ({ dur }) => {
  const p = portrait(); const exit = useExit(dur);
  const cards = [{ i: Wallet, t: "Finanças pessoais", d: "Contas, cartões, metas e orçamento" }, { i: Building2, t: "Finanças da empresa", d: "Caixa, contas a pagar e receber, fluxo" }, { i: Brain, t: "Inteligência artificial", d: "Foto de nota, texto, perguntas e alertas" }];
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", opacity: 1 - exit }}>
      <div style={{ display: "flex", flexDirection: p ? "column" : "row", gap: 36 }}>
        {cards.map((c, i) => {
          const k = useK(6 + i * 8, "bouncy"); const Icon = c.i;
          return (
            <div key={i} style={{ width: p ? 820 : 470, padding: "44px 40px", borderRadius: 32, background: C.surface, border: `1px solid ${i === 2 ? "rgba(166,255,0,0.45)" : C.lineStrong}`, opacity: k,
              transform: `translateY(${(1 - k) * 80}px) rotate(${(1 - k) * (i - 1) * 6}deg)`, boxShadow: i === 2 ? "0 0 60px rgba(166,255,0,0.15)" : "0 30px 60px rgba(0,0,0,0.4)" }}>
              <div style={{ width: 84, height: 84, borderRadius: 24, background: "rgba(166,255,0,0.1)", display: "grid", placeItems: "center", marginBottom: 28 }}><Icon size={44} color={C.lime} /></div>
              <div style={{ fontFamily: theme.font.display, fontWeight: 700, fontSize: 40, color: C.fg }}>{c.t}</div>
              <div style={{ fontFamily: theme.font.sans, fontSize: 28, color: C.muted, marginTop: 10 }}>{c.d}</div>
            </div>
          );
        })}
      </div>
      {[0, 1, 2].map((i) => <Sequence key={i} from={6 + i * 8} durationInFrames={20}><Audio src={sfx("ui-select-click")} volume={0.18} /></Sequence>)}
    </AbsoluteFill>
  );
};

export const Disclaimer: React.FC<{ dur: number }> = ({ dur }) => {
  const p = portrait(); const exit = useExit(dur); const k = useK(2, "soft");
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", opacity: 1 - exit }}>
      <div style={{ width: p ? 900 : 1300, padding: p ? 60 : 70, borderRadius: 36, background: C.surface, border: `1px solid ${C.lineStrong}`, display: "flex", flexDirection: p ? "column" : "row", gap: 48, alignItems: "center", opacity: k, transform: `scale(${0.94 + k * 0.06})` }}>
        <div style={{ width: 150, height: 150, borderRadius: 40, background: "rgba(166,255,0,0.1)", display: "grid", placeItems: "center", flexShrink: 0 }}><ShieldCheck size={84} color={C.lime} /></div>
        <div>
          <Words text="A IA ajuda a organizar e entender seus números." delay={8} size={p ? 56 : 54} hi={["ia"]} center={p} />
          <div style={{ marginTop: 22, fontFamily: theme.font.sans, fontSize: p ? 38 : 36, color: C.muted, opacity: useK(30, "smooth"), textAlign: p ? "center" : "left" }}>Ela não substitui a orientação de um profissional financeiro.</div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

/** Celular enquadrando o cupom fictício e tirando a foto. */
export const Snap: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame(); const { fps } = useVideoConfig(); const exit = useExit(dur); const p = portrait();
  const k = spring({ frame: f, fps, config: theme.spring.soft });
  const shutter = Math.round(dur * 0.62);
  const flash = interpolate(f, [shutter, shutter + 3, shutter + 14], [0, 1, 0], clamp);
  const focus = interpolate(f, [10, shutter - 4], [1.25, 1], { easing: theme.ease.out, ...clamp });
  const zoom = interpolate(f, [0, shutter], [1.18, 1.02], { easing: theme.ease.camera, ...clamp });
  const pw = p ? 500 : 430, ph = pw * 2.05;
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", opacity: 1 - exit, perspective: 1800 }}>
      <div style={{ position: "absolute", inset: 0, opacity: 0.35, filter: "blur(18px)" }}><Img src={staticFile("shots/demo-cupom.jpg")} style={{ width: "100%", height: "100%", objectFit: "cover" }} /></div>
      <div style={{ width: pw, height: ph, borderRadius: 70, background: "#050505", padding: 18, boxShadow: "0 0 0 2px #2a2a2a, 0 0 0 9px #111, 0 60px 140px rgba(0,0,0,0.9)", transform: `translateY(${(1 - k) * 200}px) rotateX(${(1 - k) * 18}deg)` }}>
        <div style={{ position: "relative", width: "100%", height: "100%", borderRadius: 54, overflow: "hidden", background: "#000" }}>
          <Img src={staticFile("shots/demo-cupom.jpg")} style={{ width: "100%", height: "78%", objectFit: "cover", transform: `scale(${zoom})`, filter: f < shutter ? `blur(${(focus - 1) * 8}px)` : undefined }} />
          {[[0, 0], [1, 0], [0, 1], [1, 1]].map(([x, y], i) => (
            <div key={i} style={{ position: "absolute", left: x ? undefined : "10%", right: x ? "10%" : undefined, top: y ? undefined : `${8 * focus}%`, bottom: y ? `${30 * focus}%` : undefined, width: 60, height: 60,
              borderTop: y ? undefined : `5px solid ${C.lime}`, borderBottom: y ? `5px solid ${C.lime}` : undefined, borderLeft: x ? undefined : `5px solid ${C.lime}`, borderRight: x ? `5px solid ${C.lime}` : undefined, borderRadius: 10 }} />
          ))}
          <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: "22%", background: "#0b0b0b", display: "grid", placeItems: "center" }}>
            <div style={{ width: 110, height: 110, borderRadius: "50%", border: "6px solid #fff", display: "grid", placeItems: "center", transform: `scale(${f >= shutter && f < shutter + 6 ? 0.88 : 1})` }}><div style={{ width: 84, height: 84, borderRadius: "50%", background: "#fff" }} /></div>
          </div>
          <div style={{ position: "absolute", top: 40, left: 0, right: 0, textAlign: "center", fontFamily: theme.font.sans, fontSize: 28, color: "#fff", textShadow: "0 2px 8px #000" }}><Camera size={26} style={{ verticalAlign: "-4px" }} /> Enquadre a nota inteira</div>
          <AbsoluteFill style={{ background: "#fff", opacity: flash }} />
        </div>
      </div>
      <Sequence from={shutter} durationInFrames={30}><Audio src={sfx("click-camera")} volume={0.5} /></Sequence>
    </AbsoluteFill>
  );
};

/** Leitura: linha de varredura sobre o cupom e campos identificados voando para o painel. */
export const Scan: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame(); const { fps } = useVideoConfig(); const exit = useExit(dur); const p = portrait();
  const scanY = interpolate(f, [8, 8 + 60], [0, 1], { easing: theme.ease.inOut, ...clamp });
  const fields = [["Estabelecimento", "Mercado Bom Preço"], ["Data", "02/12/2026"], ["Valor total", "R$ 148,90"], ["Pagamento", "Cartão de débito"], ["Itens", "5 itens lidos"], ["Categoria sugerida", "Mercado"]];
  const iw = p ? 560 : 560;
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", opacity: 1 - exit }}>
      <div style={{ display: "flex", flexDirection: p ? "column" : "row", alignItems: "center", gap: p ? 50 : 90 }}>
        <div style={{ position: "relative", width: iw, height: iw * (p ? 0.62 : 1.25), borderRadius: 28, overflow: "hidden", boxShadow: "0 40px 100px rgba(0,0,0,0.7)", border: `1px solid ${C.lineStrong}` }}>
          <Img src={staticFile("shots/demo-cupom.jpg")} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          <div style={{ position: "absolute", left: 0, right: 0, top: `${scanY * 100}%`, height: 4, background: C.lime, boxShadow: `0 0 40px 12px rgba(166,255,0,0.55)`, opacity: scanY > 0 && scanY < 1 ? 1 : 0 }} />
          <AbsoluteFill style={{ background: `linear-gradient(180deg, rgba(166,255,0,0.12) ${scanY * 100}%, transparent ${scanY * 100}%)` }} />
        </div>
        <div style={{ width: p ? 860 : 720, padding: 40, borderRadius: 32, background: C.surface, border: `1px solid ${C.lineStrong}` }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14, fontFamily: theme.font.sans, fontSize: 28, color: C.lime, marginBottom: 24 }}><Sparkles size={30} /> Lido pela IA — confira antes de lançar</div>
          {fields.map(([l, v], i) => {
            const k = spring({ frame: f - 20 - i * 9, fps, config: theme.spring.snappy });
            return (
              <div key={l} style={{ display: "flex", justifyContent: "space-between", padding: "16px 0", borderTop: i ? `1px solid ${C.line}` : undefined, opacity: k, transform: `translateX(${(1 - k) * -60}px)`, fontFamily: theme.font.sans }}>
                <span style={{ fontSize: 30, color: C.muted }}>{l}</span><span style={{ fontSize: 32, fontWeight: 700, color: l === "Valor total" ? C.lime : C.fg }}>{v}</span>
              </div>
            );
          })}
        </div>
      </div>
      <Sequence from={8} durationInFrames={70}><Audio src={sfx("sweep-fast-small")} volume={0.2} /></Sequence>
      {fields.map((_, i) => <Sequence key={i} from={20 + i * 9} durationInFrames={20}><Audio src={sfx("ui-option-select")} volume={0.1} /></Sequence>)}
    </AbsoluteFill>
  );
};

/** Recapitulação: os blocos do que foi aprendido acendem em sequência. */
export const Recap: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame(); const { fps } = useVideoConfig(); const p = portrait(); const exit = useExit(dur);
  const items = [[UserPlus, "Criar a conta"], [LayoutDashboard, "Ler o painel"], [List, "Registrar movimentações"], [CreditCard, "Contas e cartões"], [Flag, "Planejar e criar metas"], [Brain, "Usar a IA"], [Building2, "Cuidar da empresa"], [ChartColumn, "Gerar relatórios"]] as const;
  const step = (dur * 0.78) / items.length;
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", opacity: 1 - exit }}>
      <div style={{ display: "grid", gridTemplateColumns: p ? "repeat(2, 430px)" : "repeat(4, 380px)", gap: 28 }}>
        {items.map(([Icon, t], i) => {
          const on = spring({ frame: f - 10 - i * step, fps, config: theme.spring.snappy });
          return (
            <div key={t} style={{ height: p ? 220 : 200, borderRadius: 28, padding: 32, background: C.surface, border: `1px solid ${on > 0.5 ? "rgba(166,255,0,0.55)" : C.line}`, opacity: 0.35 + on * 0.65,
              transform: `scale(${0.94 + on * 0.06})`, display: "flex", flexDirection: "column", justifyContent: "space-between", boxShadow: on > 0.5 ? "0 0 40px rgba(166,255,0,0.12)" : undefined }}>
              <Icon size={46} color={on > 0.5 ? C.lime : C.faint} />
              <div style={{ fontFamily: theme.font.display, fontWeight: 700, fontSize: 34, color: C.fg }}>{t}</div>
            </div>
          );
        })}
      </div>
      {items.map((_, i) => <Sequence key={i} from={Math.round(10 + i * step)} durationInFrames={20}><Audio src={sfx("ui-select-click")} volume={0.12} /></Sequence>)}
    </AbsoluteFill>
  );
};

/** Encerramento: marca, frase final, CTA, site e Instagram. */
export const Outro: React.FC<{ dur: number; short?: boolean }> = ({ dur, short }) => {
  const f = useCurrentFrame(); const p = portrait();
  const cta = useK(short ? 30 : Math.round(dur * 0.5), "bouncy");
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: p ? 54 : 44 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 34, transform: p ? "scale(1.15)" : undefined }}><Mark size={150} delay={0} /><Wordmark size={84} delay={8} /></div>
        {!short && <div style={{ maxWidth: p ? 900 : 1300, textAlign: "center", fontFamily: theme.font.sans, fontSize: p ? 44 : 40, color: C.muted, opacity: useK(20, "smooth") }}>Agora você já sabe como utilizar a Innovai Finance para organizar melhor suas finanças.</div>}
        <div style={{ transform: `scale(${cta})`, opacity: cta, background: C.lime, color: C.limeInk, fontFamily: theme.font.display, fontWeight: 800, fontSize: p ? 64 : 58, padding: "26px 64px", borderRadius: 999, boxShadow: `0 0 ${40 + Math.sin(f / 10) * 14}px rgba(166,255,0,0.4)` }}>Comece hoje.</div>
        <div style={{ display: "flex", flexDirection: p ? "column" : "row", gap: p ? 16 : 60, alignItems: "center", fontFamily: theme.font.sans, fontSize: p ? 40 : 36, color: C.fg, opacity: useK(short ? 40 : Math.round(dur * 0.55), "smooth") }}>
          <span>innovaifinance.com.br</span><span style={{ color: C.lime }}>@innovai.solucoes</span>
        </div>
      </div>
      <Sequence from={short ? 30 : Math.round(dur * 0.5)} durationInFrames={60}><Audio src={sfx("impact-deep-whoosh")} volume={0.3} /></Sequence>
    </AbsoluteFill>
  );
};

export const ICONS = { Tags, Settings, CreditCard };
