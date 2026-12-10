import Link from "next/link";
import { Plus, LogOut } from "lucide-react";
import { getWorkspace } from "@/lib/data/workspace";
import { navFor } from "@/components/nav-config";
import { BottomNav, MobileHeader, Sidebar, WorkspaceSwitcher } from "@/components/nav";
import { Sheet } from "@/components/client";
import { TransactionForm } from "@/components/tx-form";
import { signOut } from "@/app/actions/auth";
import { loadRefs } from "./refs";
import { FabGate } from "@/components/fab-gate";
import { isPlatformAdmin } from "@/lib/radar/data";
import { WelcomeVideo } from "@/components/welcome-video";
import { createClient } from "@/lib/supabase/server";
import { planNotice } from "@/lib/plans";

export default async function WorkspaceLayout({ children, params }: { children: React.ReactNode; params: Promise<{ ws: string }> }) {
  const { ws } = await params;
  const ctx = await getWorkspace(ws);
  const refs = await loadRefs(ctx);
  const { primary, secondary: baseSecondary } = navFor(ctx.ws.kind, ctx.base);
  // Atalho para o Innovai Radar: só aparece para administradores da plataforma
  const secondary = (await isPlatformAdmin()) ? [...baseSecondary, { href: "/radar", label: "Innovai Radar", icon: "radar" }] : baseSecondary;
  // Vídeo de boas-vindas: abre uma única vez, no primeiro acesso
  const { data: profile } = await (await createClient()).from("profiles").select("tutorial_seen_at").eq("id", ctx.userId).maybeSingle();
  const showWelcome = !!profile && !profile.tutorial_seen_at;
  const planMsg = ctx.canAdmin ? planNotice(ctx.sub) : null;
  const items = ctx.all.map((w) => ({ id: w.id, name: w.name, kind: w.kind }));
  const quickAdd = (trigger: React.ReactNode) => ctx.canOperate ? <Sheet title="Novo lançamento" trigger={trigger}><TransactionForm refs={refs} /></Sheet> : null;

  return (
    <div className="flex min-h-dvh">
      <Sidebar base={ctx.base} primary={primary} secondary={secondary}
        switcher={<WorkspaceSwitcher items={items} current={ws} />}
        footer={
          <div className="space-y-2">
            {quickAdd(<button className="btn-primary w-full"><Plus size={18} /> Novo lançamento</button>)}
            <div className="flex items-center justify-between px-1">
              <Link href="/conta" className="truncate text-[12.5px] text-faint hover:text-fg">{ctx.email}</Link>
              <form action={signOut}><button className="btn-ghost btn-sm px-2" aria-label="Sair"><LogOut size={16} /></button></form>
            </div>
          </div>
        } />
      <div className="min-w-0 flex-1">
        <MobileHeader base={ctx.base} secondary={secondary} items={items} current={ws} email={ctx.email} />
        {/* pb: espaço para a barra inferior + botão flutuante + área segura do iPhone */}
        <main id="conteudo" className="mx-auto w-full max-w-6xl px-4 pb-[calc(9rem+env(safe-area-inset-bottom))] pt-5 sm:px-6 lg:px-10 lg:pb-16 lg:pt-9">
          {planMsg && (
            <Link href={`${ctx.base}/plano`} className={`no-print mb-4 flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-[13.5px] ${planMsg.tone === "warn" ? "border-warn/30 bg-warn-soft text-warn" : "border-info/30 bg-info-soft text-info"}`}>
              <span>{planMsg.text}</span><span className="shrink-0 font-semibold underline-offset-2 hover:underline">Ver planos</span>
            </Link>
          )}
          {children}
        </main>
        <FabGate>{quickAdd(
          <button className="no-print fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] right-4 z-40 flex size-14 items-center justify-center rounded-full bg-lime text-lime-ink shadow-[0_8px_30px_rgb(166_255_0/0.22)] active:scale-95 lg:hidden" aria-label="Novo lançamento"><Plus size={26} /></button>
        )}</FabGate>
        <BottomNav base={ctx.base} primary={primary} />
        {showWelcome && <WelcomeVideo guideHref={`${ctx.base}/como-usar`} />}
      </div>
    </div>
  );
}
