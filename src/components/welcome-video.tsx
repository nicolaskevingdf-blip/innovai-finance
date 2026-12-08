"use client";
import Link from "next/link";
import { useRef } from "react";
import { PlayCircle } from "lucide-react";
import { Sheet } from "@/components/client";
import { TutorialVideo } from "@/components/tutorial-video";
import { FULL_TUTORIAL } from "@/lib/tutorials";
import { markTutorialSeen } from "@/app/actions/tutorial";

/** Abre uma única vez, no primeiro acesso, com o tutorial completo. */
export function WelcomeVideo({ guideHref }: { guideHref: string }) {
  const done = useRef(false);
  const seen = () => { if (!done.current) { done.current = true; void markTutorialSeen(); } };
  return (
    <Sheet title="Boas-vindas ao Innovai Finance" defaultOpen wide onClose={seen}>
      <p className="mb-3 text-[13.5px] leading-relaxed text-muted">
        Em {FULL_TUTORIAL.minutes} minutos, veja como usar o app do primeiro lançamento aos relatórios. Você pode rever quando quiser em <b className="text-fg">Como usar</b>, no menu.
      </p>
      <TutorialVideo src={FULL_TUTORIAL} className="w-full rounded-2xl bg-black" onTime={(t) => { if (t > 5) seen(); }} />
      <div className="mt-4 flex flex-wrap gap-2">
        <Link href={guideHref} onClick={seen} className="btn-secondary"><PlayCircle size={17} /> Ver guia por temas</Link>
      </div>
    </Sheet>
  );
}
