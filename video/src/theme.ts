import { loadFont as loadMontserrat } from "@remotion/google-fonts/Montserrat";
import { loadFont as loadInter } from "@remotion/google-fonts/Inter";

export const display = loadMontserrat("normal", { weights: ["600", "700", "800"], subsets: ["latin"] }).fontFamily;
export const body = loadInter("normal", { weights: ["400", "500", "600"], subsets: ["latin"] }).fontFamily;

/** Cores oficiais do app (docs/Inovar-Finance-Resumo.pdf). */
export const C = {
  bg: "#0B0B0B",
  surface: "#131313",
  graphite: "#1E1E1E",
  lime: "#A6FF00",
  white: "#FFFFFF",
  muted: "#A3A3A3",
  coral: "#FF6B5E",
};
