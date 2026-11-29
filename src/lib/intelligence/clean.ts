const strip = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const PAY_WORDS = /^(cartao|credito|debito|dinheiro|pix|conta|especie|via|pelo|pela|cliente|fornecedor|vezes|parcelas|x)$/;

/** Remove da descrição as palavras de conta/cartão/cliente e de forma de pagamento citadas na frase. */
export function cleanDescription(desc: string, remove: string[], extraNames: string[]): string {
  const drop = new Set([...remove, ...extraNames].flatMap((r) => strip(r).split(/\s+/)).filter((w) => w.length > 1));
  const kept = desc.split(/\s+/).filter((w) => { const k = strip(w).replace(/[^a-z0-9]/g, ""); return k && !drop.has(k) && !PAY_WORDS.test(k); });
  const out = kept.join(" ").trim();
  return out ? out.charAt(0).toUpperCase() + out.slice(1) : desc;
}

