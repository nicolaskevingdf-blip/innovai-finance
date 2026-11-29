/**
 * Detecta, em uma frase, a conta, o cartão e o cliente/fornecedor citados — sempre entre os cadastrados
 * no ambiente. Funções puras: nada é inventado; sem correspondência clara, devolve null.
 */
const strip = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const words = (s: string) => strip(s).replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((w) => w.length > 1);
const GENERIC = new Set(["conta", "cartao", "credito", "debito", "banco", "corrente", "poupanca", "de", "do", "da", "pj", "pf", "principal", "minha", "meu"]);

function bestByName<T extends { id: string; name: string }>(text: string, items: T[], min = 1): T | null {
  const t = ` ${words(text).join(" ")} `;
  let best: { item: T; score: number } | null = null;
  for (const it of items) {
    const ws = words(it.name).filter((w) => !GENERIC.has(w));
    if (!ws.length) continue;
    const hits = ws.filter((w) => t.includes(` ${w} `)).length;
    if (!hits) continue;
    const score = hits / ws.length + (t.includes(` ${words(it.name).join(" ")} `) ? 1 : 0);
    if (!best || score > best.score) best = { item: it, score };
  }
  return best && best.score >= min ? best.item : null;
}

export interface Mentions {
  accountId: string | null;
  cardId: string | null;
  contactId: string | null;
  contactName: string | null;
  /** trechos a remover da descrição ("no cartão Nubank", "do cliente João") */
  remove: string[];
}

export function detectMentions(text: string, refs: { accounts: { id: string; name: string }[]; cards: { id: string; name: string }[]; contacts: { id: string; name: string; kind: string }[] }, type: "income" | "expense" | null): Mentions {
  const t = strip(text);
  const remove: string[] = [];
  const out: Mentions = { accountId: null, cardId: null, contactId: null, contactName: null, remove };

  // "no cartão Nubank", "no crédito do Inter", "no Visa"
  const cardPhrase = t.match(/\b(?:no|na|pelo|com o|com)\s+(?:cartao|credito)(?:\s+(?:de credito|do|da))?\s+([a-z0-9][a-z0-9 ]{1,30}?)(?=$|[,.;]|\s+(?:em|no|na|hoje|ontem|dia|por|de|parcel|\d))/);
  if (type !== "income") {
    // com "cartão"/"crédito" na frase basta parte do nome; sem isso, o nome inteiro precisa aparecer
    const card = (cardPhrase && bestByName(cardPhrase[1], refs.cards, 0.5)) || bestByName(t, refs.cards, /\b(cartao|credito)\b/.test(t) ? 0.5 : 1);
    if (card) { out.cardId = card.id; if (cardPhrase) remove.push(cardPhrase[0]); }
  }
  if (!out.cardId) {
    const accPhrase = t.match(/\b(?:no|na|pela|pelo|da|do|na conta(?: do| da)?|conta)\s+([a-z0-9][a-z0-9 ]{1,30}?)(?=$|[,.;]|\s+(?:em|no|na|hoje|ontem|dia|por|de|\d))/g) ?? [];
    for (const ph of accPhrase) {
      const acc = bestByName(ph, refs.accounts);
      if (acc) { out.accountId = acc.id; remove.push(ph); break; }
    }
    if (!out.accountId && /\b(dinheiro|especie|carteira)\b/.test(t)) {
      const cash = refs.accounts.find((a) => /dinheiro|carteira|caixa|especie/.test(strip(a.name)));
      if (cash) out.accountId = cash.id;
    }
  }

  // "do cliente João", "para o fornecedor ABC", "de João" (só se o nome existir no cadastro)
  const pool = refs.contacts.filter((c) => (type === "income" ? c.kind === "client" : type === "expense" ? c.kind === "supplier" : true));
  const cPhrase = t.match(/\b(?:do|da|de|para|pro|pra|ao|a)\s+(?:cliente|fornecedor|fornecedora)\s+([a-z0-9][a-z0-9 ]{1,40}?)(?=$|[,.;]|\s+(?:em|no|na|hoje|ontem|dia|por|via|\d))/);
  const contact = cPhrase ? bestByName(cPhrase[1], pool, 0.5) : bestByName(t, pool);
  if (contact) { out.contactId = contact.id; out.contactName = contact.name; } // o nome do cliente fica na descrição
  return out;
}
