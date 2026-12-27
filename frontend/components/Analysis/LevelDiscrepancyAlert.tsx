import { AnalysisData } from "@/types/analysis";
import { Riscado } from "@/components/papel/Caneta";
import { formatLevel } from "@/utils/format";

interface LevelDiscrepancyProps {
  analysis: AnalysisData;
}

const LEVEL_ORDER = {
  ESTAGIO: 1,
  JUNIOR: 2,
  PLENO: 3,
  SENIOR: 4,
};

export const LevelDiscrepancyAlert = ({ analysis }: LevelDiscrepancyProps) => {
  if (!analysis.candidateLevel || !analysis.estimatedLevel) {
    return null;
  }

  const chosenOrder =
    LEVEL_ORDER[analysis.candidateLevel as keyof typeof LEVEL_ORDER] || 0;
  const detectedOrder =
    LEVEL_ORDER[analysis.estimatedLevel as keyof typeof LEVEL_ORDER] || 0;
  const difference = detectedOrder - chosenOrder;

  const chosen = formatLevel(analysis.candidateLevel);
  const detected = formatLevel(analysis.estimatedLevel);

  if (difference === 0) {
    return (
      <section className="linha-folha border-b">
        <div>
          <h2 className="text-2xl font-extrabold leading-tight tracking-[-0.02em]">
            O nível bate: {chosen}
          </h2>
          <p className="mt-2 max-w-[62ch]">
            O currículo mostra o mesmo nível que você marcou.
          </p>
        </div>
        <p className="caneta flex items-center">Pode manter.</p>
      </section>
    );
  }

  const below = difference < 0;

  return (
    <section className="linha-folha border-b">
      <div>
        <h2 className="text-2xl font-extrabold leading-tight tracking-[-0.02em]">
          {below
            ? `Você marcou ${chosen}, mas o currículo mostra ${detected}`
            : `Você marcou ${chosen}, e o currículo já mostra ${detected}`}
        </h2>
        <p className="mt-3 max-w-[62ch]">
          {below
            ? "Pode ser que a experiência ainda não chegue lá, ou que o texto não esteja mostrando tudo o que você já fez."
            : "Pode ser que você esteja se candidatando, ou negociando salário, abaixo do que o currículo sustenta."}
        </p>
        <ul className="mt-4 max-w-[62ch] list-disc space-y-1.5 pl-5 marker:text-lapis">
          {(below
            ? [
                "Veja os pontos fracos na análise completa.",
                `Faça projetos que mostrem trabalho de nível ${chosen}.`,
                "Refaça a análise em 3 a 6 meses.",
              ]
            : [
                `Considere se apresentar como ${detected}.`,
                "Use os pontos fortes desta análise ao negociar salário.",
                "Procure vagas com mais responsabilidade.",
              ]
          ).map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>
      <p
        aria-hidden="true"
        className="flex flex-wrap items-baseline gap-x-4 text-[2.25rem] font-extrabold leading-tight tracking-[-0.02em] lg:flex-col lg:justify-center"
      >
        <Riscado>{chosen}</Riscado>
        <span className="-rotate-3 font-caneta text-[2.75rem] tracking-normal text-caneta">
          {detected}
        </span>
      </p>
    </section>
  );
};
