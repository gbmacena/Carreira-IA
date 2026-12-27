import React from "react";
import { TracoLendo } from "@/components/papel/Caneta";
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
      <TracoLendo className="w-40" />
      <p>{mensagem}</p>
    </div>
  );
}
