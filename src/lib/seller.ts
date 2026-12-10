/** Quem oferece o serviço (Decreto 7.962/2013, art. 2º). Configurado por variáveis de ambiente no servidor. */
export const SELLER = {
  name: process.env.SELLER_NAME?.trim() || null,
  doc: process.env.SELLER_DOC?.trim() || null,
  email: process.env.SUPPORT_EMAIL?.trim() || null,
  address: process.env.SELLER_ADDRESS?.trim() || null,
};
export const LEGAL_UPDATED = "10/12/2026";
