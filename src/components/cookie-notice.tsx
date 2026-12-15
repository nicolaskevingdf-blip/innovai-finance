"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const KEY = "innovai.cookies.v1";

/** Aviso de cookies. Só usamos cookies próprios e necessários, então é informativo (sem bloqueio nem consentimento). */
export function CookieNotice() {
  const path = usePathname();
  const [show, setShow] = useState(false);
  useEffect(() => { try { setShow(!localStorage.getItem(KEY)); } catch { /* navegação privada */ } }, []);
  // Na área logada a pessoa já viu o aviso no site público; lá ele cobriria a navegação.
  if (!show || path.startsWith("/w/") || path.startsWith("/onboarding") || path.startsWith("/radar")) return null;
  const close = () => { try { localStorage.setItem(KEY, "1"); } catch { /* ignora */ } setShow(false); };
  return (
    <div role="region" aria-label="Aviso de cookies" className="no-print fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-50 mx-auto flex max-w-xl items-center gap-3 rounded-xl border border-line-strong bg-surface-2 px-4 py-3 text-[13px] text-muted shadow-lg">
      <p className="flex-1">Usamos só cookies próprios: para manter você conectado e, se você veio por indicação, lembrar quem indicou. Sem anúncios nem rastreamento. <Link href="/cookies" className="text-fg underline">Saiba mais</Link></p>
      <button onClick={close} className="btn-secondary btn-sm shrink-0">Entendi</button>
    </div>
  );
}
