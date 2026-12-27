import React from "react";
import { Logo } from "@/components/papel/Logo";

export default function LoadingSpinner({
  mensagem = "Carregando...",
}: {
  mensagem?: string;
}) {
  return (
    <div
      role="status"
      className="flex min-h-screen flex-col items-center justify-center gap-5 px-6"
    >
      <Logo className="text-4xl" />
      <span
        aria-hidden="true"
        className="lendo block h-[3px] w-40 origin-left rounded-full bg-caneta"
      />
      <p>{mensagem}</p>
    </div>
  );
}
