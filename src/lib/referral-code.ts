/** Cookie próprio que guarda o código de quem indicou (30 dias). Só serve para vincular a indicação no cadastro. */
export const REF_COOKIE = "innovai_ref";
export const REF_MAX_AGE = 60 * 60 * 24 * 30;
const CODE = /^[A-Z2-9]{7}$/;

export function normalizeRefCode(v: string | null | undefined): string | null {
  const c = (v ?? "").trim().toUpperCase();
  return CODE.test(c) ? c : null;
}

export function referralLink(site: string, code: string) {
  return `${site.replace(/\/$/, "")}/cadastro?ref=${code}`;
}
