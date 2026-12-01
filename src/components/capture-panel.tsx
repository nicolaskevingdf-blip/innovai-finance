"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { Camera, FileSpreadsheet, ImageUp, Loader2, Mic, MicOff, PenLine, Send } from "lucide-react";
import { readDocument } from "@/app/actions/document-entry";
import { captureStatement, captureText } from "@/app/actions/inbox";
import { compress, readQr } from "./document-capture";
import { ActionForm, Sheet, Submit } from "./client";

/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * “Adicionar informação financeira”: foto, imagem/PDF, texto, voz ou extrato.
 * Tudo vira um item da Caixa de Entrada com o lançamento preparado para revisão — nada é lançado sem confirmação.
 */
export function CapturePanel({ ws, base, accounts, canImport, compact }: { ws: string; base: string; accounts: { id: string; name: string }[]; canImport: boolean; compact?: boolean }) {
  const router = useRouter();
  const cam = useRef<HTMLInputElement>(null), pick = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<"none" | "write">("none");
  const [text, setText] = useState("");
  const [listening, setListening] = useState(false);
  const [speechOK, setSpeechOK] = useState(false);
  const rec = useRef<any>(null);
  useEffect(() => { setSpeechOK("webkitSpeechRecognition" in window || "SpeechRecognition" in window); }, []);

  const open = (id: string) => router.push(`${base}/inteligencia/caixa/${id}`);

  const sendFiles = async (list: FileList | null) => {
    if (!list?.length) return;
    setError(null); setBusy("Preparando o documento…");
    try {
      const files = await Promise.all(Array.from(list).slice(0, 4).map(compress));
      const qr = (await Promise.all(files.map(readQr))).find(Boolean) ?? "";
      const fd = new FormData();
      fd.set("ws", ws); fd.set("qr", qr);
      files.forEach((f) => fd.append("files", f));
      setBusy("Lendo o documento…");
      const r = await readDocument(fd);
      if (!r.ok) { setError(r.error); return; }
      setBusy("Abrindo a revisão…");
      open(r.inboxId);
    } catch {
      setError("Não foi possível enviar o documento. Verifique sua conexão e tente novamente.");
    } finally {
      setBusy(null);
      if (cam.current) cam.current.value = "";
      if (pick.current) pick.current.value = "";
    }
  };

  const sendText = async (t = text, via: "text" | "voice" = "text") => {
    if (t.trim().length < 3) return;
    setError(null); setBusy("Interpretando…");
    const r = await captureText(ws, t, via).catch(() => ({ ok: false as const, error: "Falha de conexão. Tente novamente." }));
    if (!r.ok) { setBusy(null); setError(r.error); return; }
    setBusy("Abrindo a revisão…");
    open(r.id);
  };

  const toggleVoice = () => {
    if (listening) { rec.current?.stop(); return; }
    const SR = (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition;
    if (!SR) return;
    const r = new SR();
    r.lang = "pt-BR"; r.interimResults = false; r.maxAlternatives = 1;
    r.onresult = (e: any) => { const t = e.results[0][0].transcript as string; setText(t); setMode("write"); void sendText(t, "voice"); };
    r.onend = () => setListening(false);
    r.onerror = () => { setListening(false); setError("Não consegui ouvir. Verifique a permissão do microfone ou escreva a mensagem."); };
    rec.current = r; r.start(); setListening(true); setError(null);
  };

  const btn = "flex min-h-[4.5rem] flex-col items-center justify-center gap-1.5 rounded-2xl border border-line bg-surface-2 px-2 py-3 text-center text-[12.5px] font-medium leading-tight text-fg transition active:scale-[0.98] hover:border-line-strong disabled:opacity-50";
  return (
    <div>
      <input ref={cam} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => sendFiles(e.target.files)} />
      <input ref={pick} type="file" accept="image/*,application/pdf" multiple className="hidden" onChange={(e) => sendFiles(e.target.files)} data-testid="capture-file" />
      <div className={clsx("grid gap-2", compact ? "grid-cols-4" : "grid-cols-2 sm:grid-cols-4")}>
        <button type="button" disabled={!!busy} onClick={() => cam.current?.click()} className={btn}><Camera size={20} className="text-lime" /> Fotografar documento</button>
        <button type="button" disabled={!!busy} onClick={() => pick.current?.click()} className={btn}><ImageUp size={20} className="text-lime" /> Imagem ou PDF</button>
        <button type="button" disabled={!!busy} onClick={() => setMode(mode === "write" ? "none" : "write")} className={clsx(btn, mode === "write" && "border-lime/50")}><PenLine size={20} className="text-lime" /> Escrever</button>
        <button type="button" disabled={!speechOK || (!!busy && !listening)} onClick={toggleVoice} className={clsx(btn, listening && "border-lime text-lime")} aria-label={listening ? "Parar gravação" : "Falar um lançamento"} title={speechOK ? undefined : "Seu navegador não oferece reconhecimento de voz"}>
          {listening ? <MicOff size={20} /> : <Mic size={20} className={speechOK ? "text-lime" : "text-faint"} />} {listening ? "Ouvindo… toque para parar" : speechOK ? "Falar" : "Voz indisponível"}
        </button>
      </div>
      {canImport && (
        <Sheet title="Importar extrato bancário" trigger={<button type="button" disabled={!!busy} className="btn-secondary mt-2 h-11 w-full"><FileSpreadsheet size={18} className="text-lime" /> Importar extrato (OFX ou CSV)</button>}>
          <ActionForm action={captureStatement} keepOpen onDone={(st) => { const href = (st?.data as { href?: string } | undefined)?.href; if (href) window.location.assign(href); }}>
            <input type="hidden" name="ws" value={ws} />
            <p className="text-[13.5px] text-muted">No app ou site do banco, exporte o extrato em <b className="text-fg">OFX</b> (Money/Quicken) ou <b className="text-fg">CSV</b>. A Innovai compara cada linha com o que já está lançado e você confirma o que entra. Nada é importado automaticamente.</p>
            <label className="block"><span className="label">Conta do extrato</span>
              <select name="account_id" className="input" defaultValue={accounts[0]?.id ?? ""}>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
            </label>
            <label className="block"><span className="label">Arquivo</span><input type="file" name="file" accept=".ofx,.csv,.txt,text/csv,application/x-ofx" className="input py-2.5" /></label>
            <Submit className="h-12 w-full" pendingText="Lendo o extrato…">Ler e conciliar</Submit>
          </ActionForm>
        </Sheet>
      )}

      {mode === "write" && (
        <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); void sendText(); }}>
          <input autoFocus value={text} onChange={(e) => setText(e.target.value)} maxLength={300} placeholder="Ex.: hoje gastei 85 reais no mercado no cartão Nubank" className="input h-12 flex-1" aria-label="Mensagem do lançamento" />
          <button type="submit" disabled={!!busy || text.trim().length < 3} className="btn-primary h-12 w-12 shrink-0 px-0" aria-label="Enviar">{busy ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}</button>
        </form>
      )}
      {busy && <p className="mt-2 flex items-center gap-2 text-[13px] text-muted" role="status"><Loader2 size={14} className="animate-spin" /> {busy}</p>}
      {error && <p role="alert" className="mt-2 text-[13px] text-neg">{error}</p>}
    </div>
  );
}
