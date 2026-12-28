import Image from "next/image";
import { Riscado } from "@/components/papel/Caneta";

const FRASES = [
  {
    antes: "Manutenção do sistema de rastreio de entregas.",
    pergunta: "Quantas pessoas usam o rastreio?",
    resposta: "uns 40 motoristas, todo dia",
    depois:
      "Mantive o sistema de rastreio de entregas que cerca de 40 motoristas usam todo dia.",
  },
  {
    antes: "Desenvolvimento de telas em React.",
    pergunta: "Quantas telas você desenvolveu?",
    resposta: "12, quase todas do rastreio",
    depois: "Desenvolvi 12 telas em React, quase todas do rastreio.",
  },
];
const VISUAIS = [
  ["classic", "Clássico"],
  ["compact", "Compacto"],
  ["detailed", "Detalhado"],
];

export function CurriculoNovo() {
  return (
    <section className="border-t border-tinta py-16 lg:py-24">
      <div className="mb-8 grid gap-3 lg:grid-cols-2 lg:items-end lg:gap-16">
        <h2 className="titulo-secao">Depois, a IA pergunta e reescreve</h2>
        <p className="max-w-[60ch]">
          Você responde o que souber e pula o resto. Cada frase nova aparece
          junto da antiga, para você aceitar, editar ou manter a original.
        </p>
      </div>
      <div className="folha">
        {FRASES.map(({ antes, pergunta, resposta, depois }) => (
          <div key={antes} className="linha-folha border-b">
            <dl className="max-w-[62ch] space-y-3">
              <div>
                <dt className="text-[0.9375rem] text-lapis">Antes</dt>
                <dd>
                  <Riscado>{antes}</Riscado>
                </dd>
              </div>
              <div>
                <dt className="text-[0.9375rem] text-lapis">Depois</dt>
                <dd className="text-lg font-bold leading-snug">{depois}</dd>
              </div>
            </dl>
            <dl className="space-y-3">
              <div>
                <dt className="text-[0.9375rem] text-lapis">A IA perguntou</dt>
                <dd>{pergunta}</dd>
              </div>
              <div>
                <dt className="text-[0.9375rem] text-lapis">Marina respondeu</dt>
                <dd>{resposta}</dd>
              </div>
            </dl>
          </div>
        ))}
        <div className="px-margem py-9">
          <h3 className="text-xl font-extrabold leading-snug">
            Baixe o PDF em um de três visuais
          </h3>
          <ul className="mt-5 grid max-w-[52rem] grid-cols-3 gap-3 sm:gap-8">
            {VISUAIS.map(([arquivo, nome]) => (
              <li key={arquivo}>
                <Image
                  src={`/visuais/${arquivo}.webp`}
                  alt=""
                  width={520}
                  height={735}
                  unoptimized
                  className="block h-auto w-full border border-linha"
                />
                <p className="mt-2 font-bold max-sm:text-[0.9375rem]">{nome}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
