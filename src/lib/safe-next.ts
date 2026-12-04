/**
 * Destino seguro após login/confirmação: aceita só caminhos internos ("/algo").
 * Recusa "//site", "/\site" (o navegador trata "\" como "/") e caracteres de controle/espaço,
 * que permitiriam redirecionar o usuário para outro site (open redirect).
 */
export function safeNext(n: string | null | undefined, fallback = "/inicio"): string {
  if (!n || !n.startsWith("/") || n.startsWith("//")) return fallback;
  if (/[\\\s\u0000-\u001f\u007f]/.test(n)) return fallback;
  return n;
}
