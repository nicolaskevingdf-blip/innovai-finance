import Link from "next/link";
import { CheckCircle2, Circle, X } from "lucide-react";
import { Card, Progress } from "./ui";
import { dismissInsight } from "@/app/actions/workspace";

export interface Step { label: string; hint: string; done: boolean; href?: string; optional?: boolean }
export const GUIDE_KEY = "guide:first-steps";

/**
 * “Vamos preparar sua Innovai”: guia de primeiros passos. Some sozinho quando tudo está feito
 * e pode ser ocultado a qualquer momento (fica registrado por usuário e ambiente).
 */
export function FirstSteps({ steps, ws, hidden }: { steps: Step[]; ws?: string; hidden?: boolean }) {
  if (hidden || steps.every((s) => s.done)) return null;
  const done = steps.filter((s) => s.done).length;
  const next = steps.find((s) => !s.done && !s.optional) ?? steps.find((s) => !s.done);
  return (
    <div data-testid="first-steps"><Card>
      <div className="flex items-start justify-between gap-3 px-4 pt-4 sm:px-5 sm:pt-5">
        <div className="min-w-0">
          <h2 className="text-[15px] font-semibold">Vamos preparar sua Innovai</h2>
          <p className="mt-0.5 text-[13px] text-muted">{done} de {steps.length} concluídos{next ? <> · próximo: <span className="text-fg">{next.label.toLowerCase()}</span></> : null}</p>
        </div>
        {ws && (
          <form action={dismissInsight}>
            <input type="hidden" name="ws" value={ws} /><input type="hidden" name="key" value={GUIDE_KEY} />
            <button className="btn-ghost size-9 shrink-0 rounded-full p-0" aria-label="Ocultar guia" title="Ocultar guia"><X size={16} /></button>
          </form>
        )}
      </div>
      <div className="px-4 pt-3 sm:px-5"><Progress pct={(done / steps.length) * 100} /></div>
      <ol className="px-4 pb-3 pt-1 sm:px-5">
        {steps.map((s) => {
          const body = (
            <span className="flex items-start gap-3 py-2.5">
              {s.done ? <CheckCircle2 size={19} className="mt-0.5 shrink-0 text-lime" /> : <Circle size={19} className="mt-0.5 shrink-0 text-faint" />}
              <span className="min-w-0">
                <span className={s.done ? "block text-[14px] text-muted line-through decoration-line-strong" : "block text-[14px] font-medium"}>{s.label}{s.optional && !s.done && <span className="font-normal text-faint"> (opcional)</span>}</span>
                {!s.done && <span className="block text-[12.5px] text-faint">{s.hint}</span>}
              </span>
            </span>
          );
          return <li key={s.label} className="border-t border-line first:border-t-0">{s.href && !s.done ? <Link href={s.href} className="block rounded-lg hover:bg-surface-2">{body}</Link> : body}</li>;
        })}
      </ol>
    </Card></div>
  );
}
