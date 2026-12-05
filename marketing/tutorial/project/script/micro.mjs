// Mini tutoriais: recortes do tutorial principal com abertura e fechamento próprios.
import { BEATS as T } from "./tutorial.mjs";
const pick = (ids) => ids.map((id) => { const b = T.find((x) => x.id === id); if (!b) throw new Error(id); return { ...b, ch: 1 }; });
const card = (t, s) => ({ ch: 1, id: "titulo", text: "", v: { k: "chapter", n: "?", t, s } });
const fim = (id) => ({ ch: 2, id: "fim-" + id, text: "Pronto! Agora é com você. Innovai Finance.", say: "Pronto! Agora é com você. Inovái Fáinens.", v: { k: "custom", c: "Outro", phase: 1 } });
export const MICROS = {
  "como-lancar-nota-por-foto": { t: "Nota fiscal por foto", s: "Da foto ao lançamento em segundos", ids: ["nota-botao", "nota-foto", "nota-leitura", "nota-revisao", "nota-ajustar", "nota-confirmar"] },
  "como-registrar-um-gasto": { t: "Registrar um gasto", s: "Despesas, receitas e parcelas", ids: ["mov-novo", "mov-tipo", "mov-historico", "mov-campos", "mov-opcoes", "mov-salvar"] },
  "entenda-o-saldo-disponivel": { t: "Saldo disponível", s: "Quanto você pode gastar de verdade", ids: ["painel-intro", "painel-disponivel", "painel-explicacao", "painel-saldos", "painel-proximas"] },
  "fatura-e-parcelas-do-cartao": { t: "Cartão de crédito", s: "Fatura, limite e parcelas", ids: ["cartoes-resumo", "cartoes-fatura", "cartoes-compromisso", "cartoes-pagar"] },
  "contas-do-mes": { t: "Contas do mês", s: "O que vence agora e no mês que vem", ids: ["contasmes-visao", "contasmes-resumo", "contasmes-proximo"] },
};
export function micro(name) {
  const m = MICROS[name];
  return { CHAPTERS: [["", ""], [m.t, m.s], ["", ""]], BEATS: [{ ...card(m.t, m.s), v: { k: "chapter", n: "", t: m.t, s: m.s } }, ...pick(m.ids), fim(name)] };
}
