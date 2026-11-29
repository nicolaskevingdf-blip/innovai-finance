"use client";
import { useState } from "react";
import { Link2, ShieldAlert } from "lucide-react";
import { attachToExisting } from "@/app/actions/inbox";
import { formatBRL } from "@/lib/finance/money";
import { fmtDate } from "@/lib/finance/dates";
import type { Duplicate } from "@/lib/intelligence/types";

const DUP: Record<Duplicate["kind"], string> = {
  arquivo: "Este mesmo arquivo já foi enviado",
  chave: "Esta nota fiscal (mesma chave de acesso) já foi registrada",
  nota: "Uma nota com o mesmo CNPJ e número já foi recebida",
  valor: "Lançamento com o mesmo valor em data próxima",
};

/** Aviso de movimentação parecida. Não bloqueia: o usuário decide se é a mesma compra. */
export function DuplicateList({ ws, inboxId, duplicates, onAttached }: { ws: string; inboxId: string | null; duplicates: Duplicate[]; onAttached?: () => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  if (!duplicates.length) return null;
  const attach = async (tx: string) => {
    if (!inboxId) return;
    setBusy(tx); setErr(null);
    const r = await attachToExisting(ws, inboxId, tx);
    setBusy(null);
    if (!r.ok) { setErr(r.error ?? "Não foi possível anexar."); return; }
    onAttached?.();
  };
  return (
    <div className="rounded-xl border border-warn/30 bg-warn-soft px-3 py-2.5 text-[12.5px] text-warn">
      <div className="flex items-center gap-1.5 font-medium"><ShieldAlert size={14} /> Possível duplicidade</div>
      <p className="mt-0.5 text-warn/90">Encontramos uma movimentação parecida. Deseja conferir antes de continuar?</p>
      <ul className="mt-1.5 space-y-1.5">
        {duplicates.map((d, i) => (
          <li key={i} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <span className="min-w-0">{DUP[d.kind]}{d.description ? `: “${d.description}”` : ""}{d.amountCents ? ` · ${formatBRL(d.amountCents)}` : ""} ({fmtDate((d.date ?? d.when).slice(0, 10))}).</span>
            {d.txId && inboxId && d.kind === "valor" && (
              <button type="button" disabled={!!busy} onClick={() => attach(d.txId!)} className="btn-secondary btn-sm h-8 shrink-0 text-fg"><Link2 size={13} /> {busy === d.txId ? "Anexando…" : "É este: só anexar"}</button>
            )}
          </li>
        ))}
      </ul>
      {err && <p className="mt-1 text-neg">{err}</p>}
      <p className="mt-1.5 text-warn/80">Se for uma compra diferente, confira os dados e confirme normalmente.</p>
    </div>
  );
}
