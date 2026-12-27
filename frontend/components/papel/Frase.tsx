import type { FraseCorrigida } from "@/constants/frases";
import { Riscado } from "./Caneta";

export function Frase({
  frase,
  animado,
}: {
  frase: FraseCorrigida;
  animado?: boolean;
}) {
  return (
    <>
      {frase.antes && `${frase.antes} `}
      <Riscado animado={animado}>{frase.riscada}</Riscado>
      {frase.depois && ` ${frase.depois}`}
    </>
  );
}

export function NotaDaFrase({ frase }: { frase: FraseCorrigida }) {
  return (
    <>
      {frase.nota.map((linha) => (
        <span key={linha} className="lg:block">
          {linha}{" "}
        </span>
      ))}
    </>
  );
}
