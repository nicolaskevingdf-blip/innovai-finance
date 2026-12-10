import Link from "next/link";
import type { ReactNode } from "react";
import { LEGAL_UPDATED, SELLER } from "@/lib/seller";

/** Rodapé das páginas públicas: links legais e identificação de quem oferece o serviço. */
export function SiteFooter() {
  return (
    <footer className="border-t border-line py-6 text-[13px] text-faint">
      <nav aria-label="Informações legais" className="flex flex-wrap gap-x-4 gap-y-2">
        <Link href="/precos" className="hover:text-fg">Preços</Link>
        <Link href="/termos" className="hover:text-fg">Termos de uso</Link>
        <Link href="/privacidade" className="hover:text-fg">Privacidade</Link>
        <Link href="/cookies" className="hover:text-fg">Cookies</Link>
        <Link href="/reembolso" className="hover:text-fg">Reembolso</Link>
      </nav>
      <p className="mt-3">© {new Date().getFullYear()} Innovai Finance{SELLER.name ? ` · ${SELLER.name}` : ""}{SELLER.doc ? ` · ${SELLER.doc}` : ""}{SELLER.address ? ` · ${SELLER.address}` : ""}
        {SELLER.email ? <> · <a href={`mailto:${SELLER.email}`} className="hover:text-fg">{SELLER.email}</a></> : null}</p>
    </footer>
  );
}

export function Contact() {
  return SELLER.email ? <a href={`mailto:${SELLER.email}`} className="text-fg underline">{SELLER.email}</a> : <span>pelo e-mail de suporte informado no rodapé</span>;
}

export function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-2xl px-5">
      <main id="conteudo" className="py-12 text-[15px] leading-relaxed text-muted [&_h2]:mt-8 [&_h2]:text-[17px] [&_h2]:font-semibold [&_h2]:text-fg [&_li]:mt-1 [&_p]:mt-2 [&_ul]:mt-2 [&_ul]:list-disc [&_ul]:pl-5">
        <Link href="/" className="text-[13px] text-faint hover:text-fg">← Innovai Finance</Link>
        <h1 className="mt-6 text-2xl font-semibold text-fg">{title}</h1>
        <p className="!mt-1 text-[13px] text-faint">Última atualização: {LEGAL_UPDATED}</p>
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
