"use client";
import { useRef, useState } from "react";
import clsx from "clsx";
import { Download, PlayCircle } from "lucide-react";
import { TutorialVideo, type TutorialVideoHandle } from "@/components/tutorial-video";
import { CHAPTERS, FULL_TUTORIAL, MICROS, fmtClock } from "@/lib/tutorials";

export function FullTutorial() {
  const player = useRef<TutorialVideoHandle>(null);
  const [now, setNow] = useState(0);
  const current = CHAPTERS.reduce((acc, c, i) => (now >= c.t ? i : acc), 0);
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_260px]">
      <TutorialVideo ref={player} src={FULL_TUTORIAL} className="w-full rounded-2xl bg-black" onTime={setNow} />
      <div>
        <div className="eyebrow mb-2">Capítulos</div>
        <ol className="grid grid-cols-1 gap-1 sm:grid-cols-2 lg:grid-cols-1">
          {CHAPTERS.map((c, i) => (
            <li key={c.t}>
              <button type="button" onClick={() => player.current?.seek(c.t)}
                className={clsx("flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-[13.5px] transition-colors hover:bg-surface-3", i === current && now > 0 && "bg-surface-3 text-fg")}>
                <span className="tabular-nums text-faint">{fmtClock(c.t)}</span>
                <span className="min-w-0 truncate">{c.title}</span>
              </button>
            </li>
          ))}
        </ol>
        <a href={FULL_TUTORIAL.h} download className="btn-ghost btn-sm mt-3"><Download size={15} /> Baixar vídeo</a>
      </div>
    </div>
  );
}

export function MicroList() {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {MICROS.map((m) => (
        <div key={m.slug} className="overflow-hidden rounded-2xl border border-line bg-surface-2">
          {open === m.slug ? (
            <TutorialVideo src={m} autoPlay className="w-full bg-black" />
          ) : (
            <button type="button" onClick={() => setOpen(m.slug)} className="group relative block w-full" aria-label={`Assistir: ${m.title}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={m.poster} alt="" loading="lazy" className="aspect-video w-full object-cover opacity-80 transition-opacity group-hover:opacity-100" />
              <span className="absolute bottom-3 right-3 flex items-center gap-1.5 rounded-full bg-lime px-3 py-1.5 text-[12.5px] font-semibold text-lime-ink shadow"><PlayCircle size={15} /> Assistir</span>
            </button>
          )}
          <div className="px-4 py-3">
            <div className="text-[14.5px] font-semibold">{m.title}</div>
            <div className="text-[13px] text-muted">{m.subtitle}</div>
          </div>
        </div>
      ))}
    </div>
  );
}
