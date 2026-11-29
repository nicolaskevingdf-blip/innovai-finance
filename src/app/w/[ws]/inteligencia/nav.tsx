import Link from "next/link";

const ITEMS = [
  { key: "inicio", label: "Visão geral", path: "" },
  { key: "caixa", label: "Caixa de entrada", path: "/caixa" },
  { key: "insights", label: "Insights", path: "/insights" },
  { key: "assistente", label: "Assistente", path: "/insights?aba=assistente" },
  { key: "regras", label: "Regras inteligentes", path: "/regras" },
];

/** Navegação da Innovai Intelligence (rolagem horizontal no celular). */
export function IntelNav({ base, active, counts }: { base: string; active: string; counts?: Partial<Record<string, number>> }) {
  return (
    <nav aria-label="Innovai Intelligence" className="no-scrollbar -mx-4 mb-5 flex gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      {ITEMS.map((i) => (
        <Link key={i.key} href={`${base}/inteligencia${i.path}`} data-active={i.key === active} aria-current={i.key === active ? "page" : undefined} className={`chip shrink-0 ${i.key === "assistente" ? "lg:hidden" : ""}`}>
          {i.label}
          {counts?.[i.key] ? <span className="num rounded-full bg-lime-soft px-1.5 text-[11px] text-lime">{counts[i.key]}</span> : null}
        </Link>
      ))}
    </nav>
  );
}
