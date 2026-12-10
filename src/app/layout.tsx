import type { Metadata, Viewport } from "next";
import { Inter, Montserrat } from "next/font/google";
import "./globals.css";
import { SWRegister } from "@/components/sw-register";
import { CookieNotice } from "@/components/cookie-notice";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"], display: "swap" });
const montserrat = Montserrat({ variable: "--font-montserrat", subsets: ["latin"], weight: ["500", "600", "700", "800"], display: "swap" });

export const metadata: Metadata = {
  title: { default: "Innovai Finance", template: "%s · Innovai Finance" },
  description: "Gestão financeira inteligente para pessoas e pequenos negócios.",
  applicationName: "Innovai Finance",
  appleWebApp: { capable: true, title: "Innovai", statusBarStyle: "black-translucent" },
  icons: { icon: "/icons/icon.svg", apple: "/icons/apple-touch-icon.png" },
};
export const viewport: Viewport = { themeColor: "#0B0B0B", width: "device-width", initialScale: 1, viewportFit: "cover", interactiveWidget: "resizes-content" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body className={`${inter.variable} ${montserrat.variable} min-h-dvh`}>
        <a href="#conteudo" className="sr-only z-[100] rounded-lg bg-lime px-4 py-2 font-semibold text-lime-ink focus:not-sr-only focus:fixed focus:left-3 focus:top-3">Pular para o conteúdo</a>
        {children}
        <CookieNotice />
        <SWRegister />
      </body>
    </html>
  );
}
