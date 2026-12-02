"use client";
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

const EVENT = "innovai:help-open";

/**
 * Explicação de um indicador. Abre uma por vez (abrir outra fecha a anterior),
 * fecha ao tocar fora ou com Esc e acompanha a rolagem. O balão é desenhado no <body>, então
 * nunca é cortado por cartões com overflow/transform.
 */
export function Help({ children }: { children: ReactNode }) {
  const id = useId();
  const btn = useRef<HTMLButtonElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number; width: number } | null>(null);

  useEffect(() => {
    const other = (e: Event) => { if ((e as CustomEvent).detail !== id) setOpen(false); };
    window.addEventListener(EVENT, other);
    return () => window.removeEventListener(EVENT, other);
  }, [id]);

  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    const outside = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!btn.current?.contains(t) && !box.current?.contains(t)) close();
    };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { close(); btn.current?.focus(); } };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", key);
    };
  }, [open]);

  // posiciona abaixo do "?" (ou acima, se não couber), sempre dentro da tela; acompanha rolagem
  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      if (!btn.current) return;
      const r = btn.current.getBoundingClientRect();
      const vw = window.innerWidth, vh = window.innerHeight, m = 16;
      const width = Math.min(288, vw - m * 2);
      const left = Math.min(Math.max(r.left + r.width / 2 - width / 2, m), vw - width - m);
      const h = box.current?.offsetHeight ?? 120;
      const below = r.bottom + 8;
      const top = below + h > vh - 88 && r.top - 8 - h > m ? r.top - 8 - h : below;
      setPos({ top, left, width });
    };
    place();
    window.addEventListener("scroll", place, { passive: true, capture: true });
    window.addEventListener("resize", place);
    return () => { window.removeEventListener("scroll", place, { capture: true }); window.removeEventListener("resize", place); };
  }, [open]);

  const toggle = () => {
    const next = !open;
    if (next) window.dispatchEvent(new CustomEvent(EVENT, { detail: id }));
    setPos(null);
    setOpen(next);
  };

  return (
    <>
      <button ref={btn} type="button" onClick={toggle} aria-expanded={open} aria-controls={open ? id : undefined} aria-label="O que é este indicador?"
        className="inline-flex size-5 shrink-0 cursor-pointer items-center justify-center rounded-full border border-line-strong align-middle text-[10px] text-faint hover:text-fg aria-expanded:border-lime aria-expanded:text-lime sm:size-4">?</button>
      {open && createPortal(
        <div ref={box} id={id} role="tooltip" data-testid="help-pop"
          style={{ position: "fixed", top: pos?.top ?? -9999, left: pos?.left ?? 0, width: pos?.width ?? 288, visibility: pos ? "visible" : "hidden" }}
          className="z-[60] rounded-xl border border-line-strong bg-surface-2 p-3.5 text-[13.5px] font-normal normal-case leading-relaxed tracking-normal text-fg/85 shadow-2xl sm:text-[12.5px]">
          {children}
        </div>, document.body)}
    </>
  );
}
