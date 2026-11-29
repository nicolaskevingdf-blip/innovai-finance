"use client";
import { useRef, useState } from "react";
import { Camera, FileText, Loader2, Paperclip, ShieldAlert, X } from "lucide-react";
import { discardPendingDocument, readDocument, type DocumentReadResult } from "@/app/actions/document-entry";
import { formatBRL } from "@/lib/finance/money";
import { fmtDate } from "@/lib/finance/dates";
import { formatCnpj } from "@/lib/fiscal";

const MAX_SIDE = 2000;

/** Reduz fotos no navegador (envio rápido e dentro do limite). Também converte HEIC quando o navegador sabe abrir (iPhone). */
async function compress(file: File): Promise<File> {
  if (file.type === "application/pdf" || !file.type.startsWith("image/") || file.size < 350_000) return file;
  try {
    const url = URL.createObjectURL(file);
    const img = await new Promise<HTMLImageElement>((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = url; });
    const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement("canvas");
    c.width = Math.round(img.naturalWidth * scale); c.height = Math.round(img.naturalHeight * scale);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    URL.revokeObjectURL(url);
    const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, "image/jpeg", 0.85));
    return blob ? new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }) : file;
  } catch { return file; }
}

/** Lê o QR Code da NFC-e quando o navegador oferece o detector nativo (Chrome/Android). Opcional. */
async function readQr(file: File): Promise<string> {
  try {
    const BD = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => { detect: (s: ImageBitmap) => Promise<{ rawValue: string }[]> } }).BarcodeDetector;
    if (!BD || !file.type.startsWith("image/")) return "";
    const codes = await new BD({ formats: ["qr_code"] }).detect(await createImageBitmap(file));
    return codes.find((c) => /\d{44}/.test(c.rawValue))?.rawValue ?? "";
  } catch { return ""; }
}

const DUP: Record<string, string> = { arquivo: "Este mesmo arquivo já foi enviado", chave: "Esta nota fiscal (mesma chave de acesso) já foi registrada", valor: "Já existe um lançamento com o mesmo valor nesta data" };

export function DocumentCapture({ ws, onRead, onDiscard }: { ws: string; onRead: (r: DocumentReadResult) => void; onDiscard: () => void }) {
  const cam = useRef<HTMLInputElement>(null), pick = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [res, setRes] = useState<DocumentReadResult | null>(null);

  const handle = async (list: FileList | null) => {
    if (!list?.length) return;
    setError(null); setBusy("Preparando o documento…");
    try {
      const files = await Promise.all(Array.from(list).slice(0, 4).map(compress));
      const qr = (await Promise.all(files.map(readQr))).find(Boolean) ?? "";
      const fd = new FormData();
      fd.set("ws", ws); fd.set("qr", qr);
      files.forEach((f) => fd.append("files", f));
      setBusy("Lendo a nota…");
      const r = await readDocument(fd);
      if (!r.ok) { setError(r.error); return; }
      setRes(r); onRead(r);
    } catch {
      setError("Não foi possível enviar o documento. Verifique sua conexão e tente novamente.");
    } finally {
      setBusy(null);
      if (cam.current) cam.current.value = "";
      if (pick.current) pick.current.value = "";
    }
  };
  const discard = async () => {
    if (res) await discardPendingDocument(ws, res.attachments.map((a) => a.id)).catch(() => {});
    setRes(null); onDiscard();
  };

  const s = res?.suggestion;
  return (
    <div className="mt-3 border-t border-line pt-3">
      <div className="mb-2 flex items-center gap-1.5 text-[12.5px] text-muted"><FileText size={14} className="text-lime" /> Lançamento com documento (nota fiscal, cupom, recibo ou PDF)</div>
      <input ref={cam} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => handle(e.target.files)} />
      <input ref={pick} type="file" accept="image/*,application/pdf" multiple className="hidden" onChange={(e) => handle(e.target.files)} />
      {!res && (
        <div className="grid grid-cols-2 gap-2">
          <button type="button" disabled={!!busy} onClick={() => cam.current?.click()} className="btn-secondary h-11"><Camera size={17} /> Foto da nota</button>
          <button type="button" disabled={!!busy} onClick={() => pick.current?.click()} className="btn-secondary h-11"><Paperclip size={17} /> Arquivo ou PDF</button>
        </div>
      )}
      {busy && <p className="mt-2 flex items-center gap-2 text-[12.5px] text-muted"><Loader2 size={14} className="animate-spin" /> {busy}</p>}
      {error && <p role="alert" className="mt-2 text-[12.5px] text-neg">{error}</p>}

      {res && (
        <div className="space-y-2.5">
          {res.duplicates.length > 0 && (
            <div className="rounded-xl border border-neg/30 bg-neg-soft px-3 py-2.5 text-[12.5px] text-neg">
              <div className="flex items-center gap-1.5 font-medium"><ShieldAlert size={14} /> Possível duplicidade</div>
              <ul className="mt-1 space-y-0.5">{res.duplicates.map((d, i) => <li key={i}>{DUP[d.kind]}{d.description ? `: “${d.description}”` : ""} ({fmtDate(d.when.slice(0, 10))}).</li>)}</ul>
              <div className="mt-1 text-neg/80">Se for a mesma compra, descarte para não lançar duas vezes.</div>
            </div>
          )}
          {s ? (
            <div className="rounded-xl border border-line bg-surface px-3 py-2.5 text-[12.5px]">
              <div className="font-medium text-fg">{s.merchant ?? "Estabelecimento não identificado"}{s.amountCents ? <span className="num ml-1.5 text-lime">{formatBRL(s.amountCents)}</span> : null}</div>
              <div className="mt-0.5 text-faint">
                {[s.date && fmtDate(s.date) + (s.time ? ` ${s.time}` : ""), s.cnpj && `CNPJ ${formatCnpj(s.cnpj)}`, s.number && `Nota nº ${s.number}${s.series ? ` série ${s.series}` : ""}`, s.accessKey && "chave de acesso válida ✓"].filter(Boolean).join(" · ")}
              </div>
              {s.items.length > 0 && (
                <details className="mt-1.5"><summary className="cursor-pointer text-muted">{s.items.length} ite{s.items.length > 1 ? "ns" : "m"} lido{s.items.length > 1 ? "s" : ""}</summary>
                  <ul className="mt-1 max-h-40 space-y-0.5 overflow-y-auto">{s.items.map((it, i) => <li key={i} className="flex justify-between gap-3"><span className="min-w-0 truncate">{it.quantity && it.quantity !== 1 ? `${it.quantity}× ` : ""}{it.description}</span>{it.totalCents ? <span className="num shrink-0 text-muted">{formatBRL(it.totalCents)}</span> : null}</li>)}</ul>
                </details>
              )}
              {s.warnings.length > 0 && <ul className="mt-1.5 space-y-0.5 text-warn">{s.warnings.map((w) => <li key={w}>• {w}</li>)}</ul>}
              <p className="mt-1.5 text-muted">Dados preenchidos abaixo. <b className="text-fg">Confira antes de salvar</b>; campos destacados em amarelo têm leitura incerta.{res.categorySource === "historico" && " Categoria sugerida pelo seu histórico com este estabelecimento."}</p>
            </div>
          ) : res.notice && <p className="rounded-xl border border-warn/25 bg-warn-soft px-3 py-2 text-[12.5px] text-warn">{res.notice}</p>}
          <div className="flex flex-wrap items-center gap-1.5">
            {res.attachments.map((a) => <span key={a.id} className="inline-flex max-w-full items-center gap-1 rounded-md bg-surface-3 px-2 py-1 text-[12px] text-muted"><Paperclip size={12} /> <span className="truncate">{a.name}</span></span>)}
            <button type="button" onClick={discard} className="btn-ghost btn-sm ml-auto text-faint"><X size={14} /> Descartar documento</button>
          </div>
        </div>
      )}
    </div>
  );
}
