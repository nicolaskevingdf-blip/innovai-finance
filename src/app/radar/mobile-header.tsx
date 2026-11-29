"use client";
import Link from "next/link";
import { ArrowLeft, Menu } from "lucide-react";
import { Sheet } from "@/components/client";
import { InnovaiMark } from "@/components/logo";
import { NAV_ICONS } from "@/components/nav";
import { RADAR_SECONDARY } from "./nav";

export function RadarMobileHeader() {
  return (
    <header className="no-print sticky top-0 z-30 border-b border-line bg-bg/90 pt-[env(safe-area-inset-top)] backdrop-blur-xl lg:hidden">
      <div className="flex h-14 items-center gap-2.5 px-4">
        <Link href="/radar" aria-label="Radar" className="shrink-0"><InnovaiMark className="h-7 w-7" /></Link>
        <span className="font-display text-[15px] font-semibold tracking-wide">RADAR</span>
        <span className="rounded-md bg-lime-soft px-1.5 py-0.5 text-[10.5px] font-semibold text-lime">ADMIN</span>
        <div className="flex-1" />
        <Sheet title="Radar" trigger={<button className="btn-ghost size-10 rounded-full p-0" aria-label="Abrir menu"><Menu size={21} /></button>}>
          <div className="grid grid-cols-2 gap-2 pb-3">
            {RADAR_SECONDARY.map((i) => {
              const Icon = NAV_ICONS[i.icon];
              return <Link key={i.href} href={i.href} className="card flex min-h-14 items-center gap-2.5 px-3.5 py-3 text-[14px] leading-tight active:bg-surface-2">{Icon && <Icon size={18} className="shrink-0 text-lime" />} {i.label}</Link>;
            })}
          </div>
          <Link href="/inicio" className="btn-ghost w-full"><ArrowLeft size={16} /> Voltar ao aplicativo</Link>
        </Sheet>
      </div>
    </header>
  );
}
