"use client";
import { useState } from "react";
import { Sparkles } from "lucide-react";
import { createRule } from "@/app/actions/rules";
import type { RuleOfferData } from "@/app/actions/transactions";

/** Pergunta se o usuário quer manter a preferência. A regra só existe se ele aceitar. */
export function RuleOffer({ ws, offer, onDone }: { ws: string; offer: RuleOfferData; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const accept = async () => {
    setBusy(true);
    const fd = new FormData();
    Object.entries({ ws, match_field: offer.field, pattern: offer.pattern, label: offer.label, tx_type: offer.type, category_id: offer.categoryId, origin: "correction" }).forEach(([k, v]) => fd.set(k, v));
    const r = await createRule(null, fd);
    setBusy(false);
    setMsg(r?.ok ? r.message ?? "Preferência salva." : r?.error ?? "Não foi possível salvar.");
    if (r?.ok) setTimeout(onDone, 700);
  };
  const what = offer.field === "cnpj" ? `deste CNPJ (${offer.label})` : `em “${offer.label}”`;
  return (
    <div className="rounded-2xl border border-lime/30 bg-surface-2 p-4" data-testid="rule-offer">
      <div className="flex items-start gap-2.5">
        <Sparkles size={18} className="mt-0.5 shrink-0 text-lime" />
        <div className="min-w-0 text-[14px]">
          <p className="font-medium text-fg">{offer.reason === "padrao" ? `Você sempre classifica compras ${what} como ${offer.categoryName}.` : `Você classificou ${what} como ${offer.categoryName}.`}</p>
          <p className="mt-0.5 text-muted">Deseja manter essa preferência nas próximas vezes? Você pode alterar ou excluir em Minhas regras inteligentes.</p>
        </div>
      </div>
      {msg ? <p className="mt-3 text-[13px] text-lime">{msg}</p> : (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button type="button" onClick={onDone} disabled={busy} className="btn-secondary h-11">Agora não</button>
          <button type="button" onClick={accept} disabled={busy} className="btn-primary h-11">{busy ? "Salvando…" : "Manter preferência"}</button>
        </div>
      )}
    </div>
  );
}
