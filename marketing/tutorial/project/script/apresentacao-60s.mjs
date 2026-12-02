// Vídeo de apresentação — 60 s. Narrativa própria (benefícios), reaproveitando as telas reais.
export const CHAPTERS = [["Apresentação", ""]];
export const BEATS = [
  { ch: 0, id: "p60-caos", text: "Contas, cartões, parcelas, notas fiscais… É fácil perder o controle do dinheiro.", v: { k: "custom", c: "Problem", phase: 0 } },
  { ch: 0, id: "p60-marca", text: "Com a Innovai Finance, você entende as suas finanças de verdade.", v: { k: "custom", c: "Brand" } },
  { ch: 0, id: "p60-painel", text: "O painel mostra quanto você realmente pode gastar até o fim do mês, já descontando contas e faturas.", v: { k: "shot", s: "painel/painel", f: "saldo", hl: ["saldoValor"], lb: "Saldo disponível estimado" } },
  { ch: 0, id: "p60-lancar", text: "Registrar um gasto leva segundos, e a Innovai sugere a categoria pelo seu histórico.", v: { k: "shot", s: "mov/novo-preenchido", f: ["descricao", "pagoCom"], hl: ["dica", "categoria"] } },
  { ch: 0, id: "p60-cartoes", text: "Nos cartões, você acompanha a fatura, o limite e as parcelas dos próximos meses.", v: { k: "shot", s: "rec/cartoes", f: ["resumo", "fatura"], hl: ["fatura"] } },
  { ch: 0, id: "p60-foto", text: "Fotografe uma nota fiscal: a inteligência artificial lê os dados e prepara o lançamento. Você só confere e confirma.", v: { k: "custom", c: "Scan" } },
  { ch: 0, id: "p60-plano", text: "Planeje o orçamento por categoria e acompanhe as suas metas.", v: { k: "shot", s: "plan/metas", f: ["reserva", "viagem"], hl: ["reserva", "viagem"] } },
  { ch: 0, id: "p60-empresa", text: "Tem um negócio? Controle caixa, contas a pagar e fluxo de caixa em um ambiente separado.", v: { k: "shot", s: "emp/fluxo", f: ["resumo", "grafico"], hl: ["grafico"] } },
  { ch: 0, id: "p60-fim", text: "Innovai Finance. Comece hoje.", say: "Inovái Fáinens. Comece hoje.", v: { k: "custom", c: "Outro", phase: 1 } },
];
