import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Envio de documentos (fotos de notas, PDFs) por Server Actions. A Vercel limita o corpo da
    // requisição a 4,5 MB; as fotos são comprimidas no navegador antes do envio.
    serverActions: { bodySizeLimit: "4mb" },
  },
};

export default nextConfig;
