import { Fragment } from "react";
import { cn } from "@/lib/utils";

const traco = {
  fill: "none",
  stroke: "currentColor",
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

/** Sinal de certo. */
export function Visto({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      strokeWidth="2.8"
      className={cn("h-6 w-6 shrink-0 text-caneta", className)}
      {...traco}
    >
      <path d="M3.5 13.6c1.8 1.6 3.3 3.6 4.6 6C10.700 13.700 15 8 21 3.800" />
    </svg>
  );
}

/** Sinal de errado. */
export function Xis({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      strokeWidth="2.8"
      className={cn("h-6 w-6 shrink-0 text-caneta", className)}
      {...traco}
    >
      <path d="M5 5.400c4.300 3.800 9.200 9.200 13.600 14M19 4.600C14 9 9 14.200 4.600 19.600" />
    </svg>
  );
}

/** Sinal de inserção: falta algo aqui. */
export function Insercao({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      strokeWidth="2.8"
      className={cn("h-5 w-5 shrink-0 text-caneta", className)}
      {...traco}
    >
      <path d="M4 18.500 12.300 6 20 18" />
    </svg>
  );
}

/** Texto riscado. O traço passa por cima das letras e acompanha a quebra de linha. */
export function Riscado({
  children,
  animado,
}: {
  children: string;
  animado?: boolean;
}) {
  const palavras = children.split(" ");
  return (
    <s className={cn("no-underline", animado && "risco-animado")}>
      {palavras.map((palavra, i) => (
        <Fragment key={i}>
          <span
            className="risco-palavra"
            style={{ "--i": i } as React.CSSProperties}
          >
            {palavra}
            <svg
              viewBox="0 0 100 20"
              preserveAspectRatio="none"
              className="risco-traco"
              {...traco}
              strokeLinecap="butt"
            >
              <path
                d={
                  i % 2
                    ? "M0 10C28 13 62 5 100 10"
                    : "M0 10C35 5 66 14 100 10"
                }
                strokeWidth="5.5"
              />
            </svg>
          </span>
          {i < palavras.length - 1 && " "}
        </Fragment>
      ))}
    </s>
  );
}

/** Nota circulada à caneta. */
export function NotaCirculada({
  valor,
  sufixo,
  descricao,
  className,
}: {
  valor: string;
  sufixo?: string;
  descricao: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "relative inline-flex items-center justify-center px-[0.5em] py-[0.16em] font-caneta font-bold leading-none text-caneta",
        className,
      )}
    >
      <span className="sr-only">{descricao}</span>
      <span aria-hidden="true" className="translate-y-[0.06em]">
        {valor}
        {sufixo && <span className="text-[0.55em]">{sufixo}</span>}
      </span>
      <svg
        viewBox="0 0 200 130"
        preserveAspectRatio="none"
        className="traco-animado absolute inset-0 h-full w-full overflow-visible"
        strokeWidth="4"
        {...traco}
      >
        <path
          vectorEffect="non-scaling-stroke"
          d="M146 13C96-4 24 8 9 55c-13 44 41 70 98 68 55-2 92-30 86-68C187 20 128 2 74 12"
        />
      </svg>
    </span>
  );
}

/** Régua de 0 a 100 com a marca da caneta no valor. */
export function Regua({ valor }: { valor: number }) {
  const posicao = Math.min(100, Math.max(0, valor));
  return (
    <span aria-hidden="true" className="relative block h-7">
      <span className="absolute inset-x-0 bottom-1.5 border-b border-tinta" />
      {[0, 25, 50, 75, 100].map((ponto) => (
        <span
          key={ponto}
          className="absolute bottom-1.5 h-2 border-l border-tinta"
          style={{ left: ponto === 100 ? "calc(100% - 1px)" : `${ponto}%` }}
        />
      ))}
      <svg
        viewBox="0 0 12 28"
        className="absolute bottom-0 h-7 w-3 -translate-x-1/2 text-caneta"
        style={{ left: `${posicao}%` }}
        strokeWidth="3.4"
        {...traco}
      >
        <path d="M7.500 2.500C6.500 10 6 18 4.500 25.500" />
      </svg>
    </span>
  );
}

/** Traço que vai e volta enquanto algo é lido. Não indica quanto falta. */
export function TracoLendo({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn("relative block h-[3px] overflow-hidden", className)}
    >
      <span className="lendo absolute inset-y-0 left-0 w-1/4 rounded-full bg-caneta" />
    </span>
  );
}

/** Mensagem de erro, escrita na margem. */
export function ErroCaneta({
  id,
  children,
  className,
}: {
  id?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <p
      id={id}
      role="alert"
      className={cn("caneta flex items-start gap-2 leading-snug", className)}
    >
      <Xis className="mt-0.5 h-5 w-5" />
      <span className="min-w-0 break-words">{children}</span>
    </p>
  );
}
