"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/context/AuthContext";
import LoadingSpinner from "@/components/LoadingSpinner";
import { Topo } from "@/components/papel/Topo";
import { Frase, NotaDaFrase } from "@/components/papel/Frase";
import { FRASES } from "@/constants/frases";
import { Logo } from "@/components/papel/Logo";
import { CurriculoNovo } from "@/components/Inicial/CurriculoNovo";
import { FolhaExemplo } from "@/components/Inicial/FolhaExemplo";
import { PesosPorNivel } from "@/components/Inicial/PesosPorNivel";
import { ExemploVaga } from "@/components/Inicial/ExemploVaga";

const ANTES_DE_ENVIAR = [
  [
    "O arquivo",
    "PDF de até 5 MB com texto que dê para selecionar. Currículo escaneado ou salvo como imagem não pode ser lido.",
  ],
  [
    "A espera",
    "A análise e a reescrita entram numa fila e podem levar alguns minutos. Você pode fechar a página e voltar depois.",
  ],
  ["O limite", "Cada conta envia até 3 currículos por dia. PDF que não deu para ler não conta."],
  [
    "Quem lê",
    "Um modelo de inteligência artificial, não uma pessoa. O site barra frase com número, ferramenta ou cargo que você não escreveu, mas pode deixar passar. Confira cada uma antes de aceitar.",
  ],
  [
    "Seus dados",
    "Cada análise só aparece na sua conta. O PDF não fica guardado. O texto dele fica, para montar o currículo novo, até você excluir a análise.",
  ],
];

export default function LandingPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && user) {
      router.push("/dashboard");
    }
  }, [user, loading, router]);

  if (loading) {
    return <LoadingSpinner />;
  }

  if (user) {
    return <LoadingSpinner />;
  }

  return (
    <>
      <Topo>
        <Link
          href="/login"
          className="inline-flex min-h-11 items-center px-2 font-bold underline hover:no-underline"
        >
          Entrar
        </Link>
      </Topo>

      <main className="mx-auto max-w-[84rem] px-3 sm:px-8">
        <section className="folha px-margem pb-10 pt-9 sm:pb-14 sm:pt-12">
          <figure>
            <div className="relative">
              <p className="text-[length:var(--texto-manchete)] font-extrabold leading-[1.03] tracking-[-0.035em]">
                <Frase frase={FRASES.inicial} animado />
              </p>
              <p className="caneta escreve mt-4 -rotate-2 text-[1.75rem] leading-[1.15] lg:absolute lg:-bottom-2.5 lg:right-0 lg:mt-0 lg:text-[clamp(1.375rem,0.2rem+2vw,1.95rem)]">
                <NotaDaFrase frase={FRASES.inicial} />
              </p>
            </div>
            {FRASES.inicial.conversa && (
              <figcaption className="mt-6 grid gap-x-12 gap-y-3 sm:grid-cols-[auto_1fr] lg:mt-9">
                <p>
                  <span className="block text-[0.9375rem] text-lapis">
                    A IA pergunta
                  </span>
                  {FRASES.inicial.conversa.pergunta}
                </p>
                <p>
                  <span className="block text-[0.9375rem] text-lapis">
                    Você responde, e a frase muda
                  </span>
                  {FRASES.inicial.conversa.resposta}
                </p>
              </figcaption>
            )}
          </figure>

          <div className="mt-9 grid gap-6 border-t pt-8 lg:mt-12 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end lg:gap-16">
            <div>
              <h1 className="titulo-secao">
                A IA pergunta o que falta e reescreve com você.
              </h1>
              <p className="mt-3 max-w-[60ch]">
                Envie o PDF e receba nota em cinco critérios. Depois, confira o
                antes e depois de cada frase e baixe o currículo novo em um de
                três visuais. Dá para comparar com uma vaga.
              </p>
            </div>
            <Button asChild className="min-h-14 px-8 text-lg">
              <Link href="/register">Criar conta e enviar</Link>
            </Button>
          </div>
        </section>

        <section className="py-16 lg:py-24">
          <div className="mb-8 grid gap-3 lg:grid-cols-2 lg:items-end lg:gap-16">
            <h2 className="titulo-secao">Os comentários ficam na margem</h2>
            <p className="max-w-[60ch]">
              Exemplo com uma pessoa inventada. Na sua análise, os comentários
              vêm por seção.
            </p>
          </div>
          <FolhaExemplo />
        </section>

        <CurriculoNovo />

        <PesosPorNivel />

        <ExemploVaga />

        <section className="folha mb-16 px-margem py-12 lg:mb-24 lg:py-16">
          <h2 className="titulo-secao">Antes de enviar</h2>
          <dl className="mt-8">
            {ANTES_DE_ENVIAR.map(([termo, texto]) => (
              <div
                key={termo}
                className="grid gap-1 border-t py-5 md:grid-cols-[14rem_minmax(0,1fr)] md:gap-8"
              >
                <dt className="text-xl font-extrabold leading-snug">{termo}</dt>
                <dd className="max-w-[65ch]">{texto}</dd>
              </div>
            ))}
          </dl>
          <Button asChild className="mt-6 min-h-14 px-8 text-lg">
            <Link href="/register">Criar conta e enviar</Link>
          </Button>
        </section>
      </main>

      <footer className="mx-auto flex max-w-[84rem] flex-wrap items-center justify-between gap-4 px-5 pb-10 sm:px-8">
        <Logo />
        <p className="text-[0.9375rem]">
          Já tem conta?{" "}
          <Link
            href="/login"
            className="inline-flex min-h-11 items-center font-bold underline hover:no-underline"
          >
            Entrar
          </Link>
        </p>
      </footer>
    </>
  );
}
