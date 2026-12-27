import type { Config } from "tailwindcss";

const config = {
  content: [
    "./components/**/*.{ts,tsx}",
    "./app/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        mesa: "var(--mesa)",
        folha: { DEFAULT: "var(--folha)", ativa: "var(--folha-ativa)" },
        veu: "var(--veu)",
        tinta: { DEFAULT: "var(--tinta)", ativa: "var(--tinta-ativa)" },
        lapis: "var(--lapis)",
        linha: "var(--linha)",
        caneta: "var(--caneta)",
      },
      fontFamily: {
        impresso: ["var(--fonte-impresso)", "Georgia", "serif"],
        caneta: ["var(--fonte-caneta)", "cursive"],
      },
      spacing: {
        margem: "var(--margem)",
      },
    },
  },
  plugins: [],
} satisfies Config;

export default config;
