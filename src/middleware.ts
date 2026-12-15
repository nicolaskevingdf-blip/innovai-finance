import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { REF_COOKIE, REF_MAX_AGE, normalizeRefCode } from "@/lib/referral-code";

const PUBLIC = ["/", "/entrar", "/cadastro", "/recuperar-senha", "/auth", "/privacidade", "/termos", "/convite", "/manifest.webmanifest", "/offline", "/api/health", "/api/client-error", "/precos", "/api/pagamentos", "/cookies", "/reembolso"];

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return response;
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  const { data } = await supabase.auth.getUser();
  const path = request.nextUrl.pathname;
  const isPublic = PUBLIC.some((p) => path === p || (p !== "/" && path.startsWith(p + "/")) || path.startsWith("/auth"));
  if (!data.user && !isPublic) {
    const to = request.nextUrl.clone();
    to.pathname = "/entrar";
    to.searchParams.set("next", path);
    return NextResponse.redirect(to);
  }
  // link de indicação (?ref=CÓDIGO): guarda o código para vincular no cadastro
  const ref = !data.user ? normalizeRefCode(request.nextUrl.searchParams.get("ref")) : null;
  if (ref) response.cookies.set(REF_COOKIE, ref, { maxAge: REF_MAX_AGE, httpOnly: true, sameSite: "lax", secure: request.nextUrl.protocol === "https:", path: "/" });
  // cabeçalhos de segurança
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set("Permissions-Policy", "camera=(), geolocation=(), microphone=(self)");
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icons/|tutoriais/|sw.js|.*\\.(?:png|svg|jpg|webp)$).*)"],
};
