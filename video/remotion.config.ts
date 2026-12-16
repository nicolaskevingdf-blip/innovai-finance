import { Config } from "@remotion/cli/config";

// Navegador já instalado neste ambiente. Em outro computador, apague esta linha:
// o Remotion baixa o navegador dele sozinho.
Config.setBrowserExecutable("/opt/pw-browsers/chromium-1243/chrome-linux64/chrome");
Config.setVideoImageFormat("jpeg");
Config.setJpegQuality(95);
