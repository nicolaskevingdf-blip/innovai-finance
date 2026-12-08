/** Vídeos de ajuda (legendas já vêm gravadas na imagem) servidos de /public/tutoriais/v1 (nomes versionados: trocar a pasta ao atualizar os vídeos). */
export const TUTORIAL_BASE = "/tutoriais/v1";

export interface VideoSrc { h: string; v: string; poster: string; posterV: string }

export const FULL_TUTORIAL: VideoSrc & { title: string; minutes: number } = {
  title: "Tutorial completo do Innovai Finance",
  minutes: 10,
  h: `${TUTORIAL_BASE}/tutorial.mp4`,
  v: `${TUTORIAL_BASE}/tutorial-vertical.mp4`,
  poster: `${TUTORIAL_BASE}/tutorial.jpg`,
  posterV: `${TUTORIAL_BASE}/tutorial-vertical.jpg`,
};

/** Capítulos do tutorial completo (segundos). */
export const CHAPTERS: { t: number; title: string }[] = [
  { t: 0, title: "Introdução" },
  { t: 27, title: "Primeiro acesso" },
  { t: 93, title: "Painel" },
  { t: 150, title: "Movimentações" },
  { t: 218, title: "Contas e cartões" },
  { t: 292, title: "Categorias" },
  { t: 317, title: "Planejamento e metas" },
  { t: 354, title: "Inteligência Innovai" },
  { t: 420, title: "Nota fiscal por foto" },
  { t: 456, title: "Ambiente empresarial" },
  { t: 518, title: "Relatórios e histórico" },
  { t: 548, title: "Configurações" },
  { t: 572, title: "Encerramento" },
];

const micro = (slug: string, title: string, subtitle: string) => ({
  slug, title, subtitle,
  h: `${TUTORIAL_BASE}/${slug}.mp4`, v: `${TUTORIAL_BASE}/${slug}-vertical.mp4`,
  poster: `${TUTORIAL_BASE}/${slug}.jpg`, posterV: `${TUTORIAL_BASE}/${slug}-vertical.jpg`,
});

/** Mini tutoriais (30 a 60 s) por tema. */
export const MICROS = [
  micro("saldo-disponivel", "Saldo disponível", "Quanto você pode gastar de verdade"),
  micro("registrar-um-gasto", "Registrar um gasto", "Despesas, receitas e parcelas"),
  micro("contas-do-mes", "Contas do mês", "O que vence agora e no mês que vem"),
  micro("fatura-e-parcelas-do-cartao", "Cartão de crédito", "Fatura, limite e parcelas"),
  micro("nota-fiscal-por-foto", "Nota fiscal por foto", "Da foto ao lançamento em segundos"),
];

export const fmtClock = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
