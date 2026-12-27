import type { Metadata } from "next";
import { Besley, Kalam } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/context/AuthContext";

const impresso = Besley({
  subsets: ["latin"],
  variable: "--fonte-impresso",
});

const caneta = Kalam({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--fonte-caneta",
});

export const metadata: Metadata = {
  title: "CarreiraAI: seu currículo corrigido",
  description:
    "Envie o currículo em PDF e receba nota por critério, comentário em cada seção e sugestões do que reescrever. Se quiser, compare com uma vaga.",
  icons: {
    icon: { url: "/favicon.svg", type: "image/svg+xml" },
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR" className={`${impresso.variable} ${caneta.variable}`}>
      <body>
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
