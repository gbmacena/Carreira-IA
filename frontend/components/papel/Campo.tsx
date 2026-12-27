import * as React from "react";
import { Label } from "@/components/ui/label";
import { Input, type InputProps } from "@/components/ui/input";
import { ErroCaneta } from "./Caneta";

interface CampoProps extends InputProps {
  id: string;
  rotulo: string;
  ajuda?: string;
  erro?: string;
}

/** Campo com rótulo, ajuda e erro ligados por aria. Senha ganha o botão de mostrar. */
export const Campo = React.forwardRef<HTMLInputElement, CampoProps>(
  ({ id, rotulo, ajuda, erro, type, ...props }, ref) => {
    const [visivel, setVisivel] = React.useState(false);
    const senha = type === "password";
    const descricao =
      [ajuda && `${id}-ajuda`, erro && `${id}-erro`]
        .filter(Boolean)
        .join(" ") || undefined;

    return (
      <div>
        <Label htmlFor={id}>{rotulo}</Label>
        <div className="relative mt-1.5">
          <Input
            ref={ref}
            id={id}
            type={senha && visivel ? "text" : type}
            aria-invalid={erro ? true : undefined}
            aria-describedby={descricao}
            className={senha ? "pr-24" : undefined}
            {...props}
          />
          {senha && (
            <button
              type="button"
              onClick={() => setVisivel(!visivel)}
              aria-label={visivel ? "Ocultar senha" : "Mostrar senha"}
              className="absolute inset-y-0 right-0 min-w-11 px-3.5 text-[0.9375rem] underline hover:no-underline"
            >
              {visivel ? "Ocultar" : "Mostrar"}
            </button>
          )}
        </div>
        {ajuda && (
          <p id={`${id}-ajuda`} className="mt-1.5 text-[0.9375rem] text-lapis">
            {ajuda}
          </p>
        )}
        {erro && (
          <ErroCaneta id={`${id}-erro`} className="mt-1.5">
            {erro}
          </ErroCaneta>
        )}
      </div>
    );
  },
);
Campo.displayName = "Campo";
