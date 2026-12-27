import { Riscado } from "./Caneta";
import { Topo } from "./Topo";

interface FolhaDeAcessoProps {
  titulo: string;
  /** Frase de currículo riscada e o comentário sobre ela. */
  frase: { mantida: string; riscada: string; comentario: string };
  children: React.ReactNode;
}

export function FolhaDeAcesso({
  titulo,
  frase,
  children,
}: FolhaDeAcessoProps) {
  return (
    <div className="flex min-h-screen flex-col">
      <Topo />
      <main className="mx-auto w-full max-w-[84rem] flex-1 px-3 pb-10 sm:px-8 lg:flex lg:pb-14">
        <div className="folha grid w-full lg:grid-cols-[minmax(0,1fr)_29rem]">
          <section className="flex flex-col justify-center px-margem py-10 lg:order-2 lg:border-l lg:px-12">
            <h1 className="titulo-secao mb-7">{titulo}</h1>
            {children}
          </section>
          <figure className="flex flex-col justify-center border-t px-margem py-10 lg:order-1 lg:border-t-0">
            <p className="text-[clamp(2rem,0.8rem+4vw,4.5rem)] font-extrabold leading-[1.06] tracking-[-0.025em]">
              {frase.mantida}{" "}
              <Riscado animado>{frase.riscada}</Riscado>
            </p>
            <p className="caneta escreve mt-6 max-w-[24ch] -rotate-2 text-[clamp(1.5rem,1.1rem+1.4vw,2.25rem)] leading-tight">
              {frase.comentario}
            </p>
            <figcaption className="mt-8 text-[0.9375rem] text-lapis">
              Exemplo de frase comum em currículos.
            </figcaption>
          </figure>
        </div>
      </main>
    </div>
  );
}
