import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Envio de documentos (fotos de notas, PDFs) por Server Actions. A Vercel limita o corpo da
    // requisição a 4,5 MB; as fotos são comprimidas no navegador antes do envio.
    serverActions: { bodySizeLimit: "4mb" },
  },
  // Vídeos de ajuda: nomes versionados (/tutoriais/v1/...), podem ficar em cache por muito tempo
  async headers() {
    return [{ source: "/tutoriais/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] }];
  },
};

export default nextConfig;
