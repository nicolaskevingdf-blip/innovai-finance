import type { NavItem } from "@/components/nav-config";

export const RADAR_PRIMARY: NavItem[] = [
  { href: "/radar", label: "Visão geral", short: "Geral", icon: "radar" },
  { href: "/radar/concorrentes", label: "Concorrentes", icon: "building" },
  { href: "/radar/comparar", label: "Comparação", short: "Comparar", icon: "columns" },
  { href: "/radar/oportunidades", label: "Oportunidades", short: "Oportun.", icon: "lightbulb" },
  { href: "/radar/notas", label: "Notas", icon: "star" },
];
export const RADAR_SECONDARY: NavItem[] = [
  { href: "/radar/funcionalidades", label: "Funcionalidades", icon: "grid" },
  { href: "/radar/ideias", label: "Ideias", icon: "sparkles" },
  { href: "/radar/pesquisas", label: "Pesquisas e fontes", icon: "book" },
  { href: "/radar/historico", label: "Histórico", icon: "history" },
  { href: "/radar/uso", label: "Uso do app", icon: "users" },
  { href: "/radar/indicacoes", label: "Indicações", icon: "gift" },
  { href: "/radar/consumo", label: "Consumo de IA", icon: "chart" },
];
