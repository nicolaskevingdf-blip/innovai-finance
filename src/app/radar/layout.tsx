import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { BottomNav, Sidebar } from "@/components/nav";
import { requireRadarAdmin } from "@/lib/radar/data";
import { RADAR_PRIMARY, RADAR_SECONDARY } from "./nav";
import { RadarMobileHeader } from "./mobile-header";

export const metadata = { title: { default: "Innovai Radar", template: "%s · Innovai Radar" }, robots: { index: false, follow: false } };

/** Área exclusiva do administrador da plataforma. Para qualquer outro usuário, responde 404. */
export default async function RadarLayout({ children }: { children: React.ReactNode }) {
  const { user } = await requireRadarAdmin();
  return (
    <div className="flex min-h-dvh">
      <Sidebar base="/radar" primary={RADAR_PRIMARY} secondary={RADAR_SECONDARY}
        switcher={
          <div className="card flex items-center gap-2.5 px-3 py-2.5">
            <span className="font-display text-[14px] font-semibold tracking-wide">INNOVAI RADAR</span>
            <span className="ml-auto rounded-md bg-lime-soft px-1.5 py-0.5 text-[10.5px] font-semibold text-lime">ADMIN</span>
          </div>
        }
        footer={
          <div className="space-y-2 px-1">
            <Link href="/inicio" className="btn-ghost btn-sm w-full justify-start"><ArrowLeft size={15} /> Voltar ao aplicativo</Link>
            <div className="truncate text-[12px] text-faint">{user.email}</div>
          </div>
        } />
      <div className="min-w-0 flex-1">
        <RadarMobileHeader />
        <main className="mx-auto w-full max-w-6xl px-4 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-5 sm:px-6 lg:px-10 lg:pb-16 lg:pt-9">{children}</main>
        <BottomNav base="/radar" primary={RADAR_PRIMARY} />
      </div>
    </div>
  );
}
