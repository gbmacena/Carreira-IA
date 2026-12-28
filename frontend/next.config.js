// O endereço que o servidor do site usa para chegar à API. Só muda quando ele
// não é o mesmo do navegador, como dentro do Docker.
const API_URL =
  process.env.API_INTERNAL_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "http://localhost:3001";

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Só na imagem Docker, que leva o mínimo para rodar.
  output: process.env.STANDALONE === "true" ? "standalone" : undefined,
  // O cookie da sessão precisa ser do domínio do site. O resto vai direto.
  rewrites: async () => [
    { source: "/api/auth/:path*", destination: `${API_URL}/auth/:path*` },
  ],
};

module.exports = nextConfig;
