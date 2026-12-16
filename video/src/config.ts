/**
 * CONFIGURAÇÃO DO VÍDEO — altere aqui textos, tempos e música.
 *
 * - Tempos em segundos. A duração total é a soma das cenas.
 * - Nas legendas, coloque entre *asteriscos* as palavras que devem aparecer em verde.
 * - `at` é o segundo (dentro da cena) em que a legenda entra; ela fica até a próxima.
 * - Música: coloque um arquivo em video/public/music.mp3. Se ele não existir, o vídeo sai sem som.
 */
export const FPS = 30;

export const MUSIC = {
  file: "music.mp3",
  volume: 0.55,
  fadeInSec: 0.6,
  fadeOutSec: 1.5,
};

export type Caption = { at: number; text: string };

export const SCENES = {
  gancho: {
    duration: 4.5,
    lines: ["Seu banco mostra o saldo.", "Mas quanto você *PODE* *gastar?*"],
    secondAt: 1.6, // segundo em que entra a 2ª linha
  },
  saldo: {
    duration: 5.5,
    captions: [
      { at: 0.4, text: "Saiba o que você *pode* *gastar,*" },
      { at: 3.0, text: "não só o que tem no banco." },
    ] as Caption[],
  },
  foto: {
    duration: 6.5,
    // segundos dentro da cena: toque em "Fotografar", câmera abre, disparo, revisão, rolagem, toque em "Lançar"
    times: { tapFoto: 0.6, camera: 0.9, shutter: 2.2, review: 3.0, scroll: 4.4, tapLancar: 5.5 },
    captions: [
      { at: 0.3, text: "Fotografe o *cupom* *fiscal.*" },
      { at: 3.0, text: "A Innovai lê valor, loja e itens." },
      { at: 4.6, text: "*Você* *confirma.*" },
    ] as Caption[],
  },
  lancamento: {
    duration: 6,
    typed: "hoje gastei 85 reais no mercado no cartão principal",
    captions: [
      { at: 0.3, text: "Ou só escreva." },
      { at: 3.3, text: "*Pronto* *para* *lançar.*" },
    ] as Caption[],
  },
  assistente: {
    duration: 5.5,
    captions: [
      { at: 0.3, text: "Pergunte." },
      { at: 2.4, text: "A resposta vem dos *seus* *números.*" },
    ] as Caption[],
  },
  cartao: {
    duration: 4.5,
    captions: [{ at: 0.3, text: "Fatura, parcelas e limite, *sem* *surpresa.*" }] as Caption[],
  },
  empresa: {
    duration: 5.5,
    captions: [
      { at: 0.3, text: "Sua casa e sua empresa," },
      { at: 3.0, text: "no mesmo app e *sem* *misturar.*" },
    ] as Caption[],
  },
  fechamento: {
    duration: 10,
    tagline: "Seus números, com *clareza* para decidir.",
    cta: [
      { at: 3.6, text: "Em breve." },
      { at: 4.3, text: "Garanta o *Plano* *Fundador*" },
      { at: 5.0, text: "preço especial para as 100 primeiras assinaturas" },
      { at: 5.9, text: "7 dias grátis, sem cartão" },
      { at: 6.6, text: "innovaifinance.com.br" },
    ] as Caption[],
  },
};

export type SceneKey = keyof typeof SCENES;
export const ORDER: SceneKey[] = ["gancho", "saldo", "foto", "lancamento", "assistente", "cartao", "empresa", "fechamento"];
export const sec = (s: number) => Math.round(s * FPS);
export const TOTAL_FRAMES = ORDER.reduce((n, k) => n + sec(SCENES[k].duration), 0);
