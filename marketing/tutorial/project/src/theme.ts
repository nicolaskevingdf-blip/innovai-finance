import { Easing } from "remotion";
// Tokens extraídos de src/app/globals.css do app (identidade oficial Innovai)
export const theme = {
  colors: {
    bg: "#0b0b0b", surface: "#131313", surface2: "#1e1e1e", surface3: "#282828",
    line: "#232323", lineStrong: "#353535",
    fg: "#ffffff", muted: "#a3a3a3", faint: "#6b6b6b",
    lime: "#a6ff00", limeStrong: "#95e600", limeInk: "#0b0b0b",
    neg: "#ff6b5e", warn: "#f5b83d", info: "#8ab4ff",
  },
  font: { sans: "Inter, sans-serif", display: "Montserrat, Inter, sans-serif" },
  ease: {
    out: Easing.bezier(0.2, 0.8, 0.2, 1), // mesma curva das animações do app
    inOut: Easing.bezier(0.65, 0, 0.35, 1),
    in: Easing.bezier(0.55, 0, 1, 0.45),
    camera: Easing.bezier(0.45, 0, 0.15, 1),
  },
  spring: {
    smooth: { damping: 200, stiffness: 90, mass: 1 },
    snappy: { damping: 18, stiffness: 180, mass: 0.7 },
    bouncy: { damping: 11, stiffness: 140, mass: 0.8 },
    soft: { damping: 26, stiffness: 70, mass: 1 },
  },
} as const;
export const FPS = 30;
