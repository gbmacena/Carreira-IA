"use client";

import { useRef } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";

interface DialogoProps {
  aberto: boolean;
  onAbertoChange: (aberto: boolean) => void;
  titulo: string;
  descricao: React.ReactNode;
  children: React.ReactNode;
  /** Botão que recebe o foco ao abrir. Sem ele, vale o primeiro. */
  focoInicial?: React.RefObject<HTMLElement>;
  onCloseAutoFocus?: (event: Event) => void;
}

export function Dialogo({
  aberto,
  onAbertoChange,
  titulo,
  descricao,
  children,
  focoInicial,
  onCloseAutoFocus,
}: DialogoProps) {
  // Sem Trigger do Radix, quem abriu precisa receber o foco de volta aqui.
  const quemAbriu = useRef<HTMLElement | null>(null);

  return (
    <DialogPrimitive.Root open={aberto} onOpenChange={onAbertoChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-40 bg-veu" />
        <DialogPrimitive.Content
          onOpenAutoFocus={(event) => {
            quemAbriu.current = document.activeElement as HTMLElement | null;
            if (focoInicial?.current) {
              event.preventDefault();
              focoInicial.current.focus();
            }
          }}
          onCloseAutoFocus={(event) => {
            onCloseAutoFocus?.(event);
            if (event.defaultPrevented) return;
            event.preventDefault();
            quemAbriu.current?.focus();
          }}
          className="folha fixed left-1/2 top-1/2 z-50 max-h-[calc(100dvh-2rem)] w-[calc(100%-1.5rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto overscroll-contain p-6 sm:p-9"
        >
          <DialogPrimitive.Title className="text-2xl font-extrabold leading-tight tracking-[-0.02em]">
            {titulo}
          </DialogPrimitive.Title>
          <DialogPrimitive.Description asChild>
            <div className="mt-3">{descricao}</div>
          </DialogPrimitive.Description>
          <div className="mt-7 flex flex-wrap gap-3">{children}</div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
