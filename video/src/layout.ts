import { useVideoConfig } from "remotion";

/**
 * Posições de cada formato. Vertical respeita a área segura do Reels/TikTok:
 * nada de texto nos 200 px de cima nem nos 250 px de baixo.
 */
export const useLayout = () => {
  const { width, height } = useVideoConfig();
  const vertical = height > width;
  if (vertical) {
    return {
      vertical,
      caption: { left: 90, top: 230, width: width - 180, height: 300, align: "center" as const, size: 76 },
      phone: { screenH: 1150, cx: width / 2, top: 560 },
      hookSize: 104,
    };
  }
  return {
    vertical,
    caption: { left: 150, top: 0, width: 760, height, align: "left" as const, size: 84 },
    phone: { screenH: 880, cx: 1390, top: (height - 880) / 2 - 14 },
    hookSize: 112,
  };
};
