import { AnalysisData } from "@/types/analysis";
import { NotaCirculada } from "@/components/papel/Caneta";
import { formatDate, formatLevel } from "@/utils/format";
import { getScoreMessage } from "@/utils/scoreUtils";

interface AnalysisHeaderProps {
  analysis: AnalysisData;
  isCompleted: boolean;
}

export const AnalysisHeader = ({
  analysis,
  isCompleted,
}: AnalysisHeaderProps) => {
  const score =
    analysis.overallScore == null ? null : Math.round(analysis.overallScore);

  return (
    <div
      className={
        isCompleted ? "linha-folha border-b" : "border-b px-margem py-9"
      }
    >
      <div>
        <h1 className="text-[clamp(1.5rem,1.1rem+1.6vw,2.5rem)] font-extrabold leading-[1.1] tracking-[-0.025em] [overflow-wrap:anywhere] [text-wrap:wrap]">
          {analysis.fileName}
        </h1>
        <dl className="mt-5 flex flex-wrap gap-x-10 gap-y-3">
          <Dado termo="Enviado em" valor={formatDate(analysis.createdAt)} />
          {analysis.candidateLevel && (
            <Dado
              termo="Nível que você marcou"
              valor={formatLevel(analysis.candidateLevel)}
            />
          )}
          {analysis.estimatedLevel && (
            <Dado
              termo="Nível estimado pela IA"
              valor={formatLevel(analysis.estimatedLevel)}
            />
          )}
        </dl>
      </div>
      {isCompleted && (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 lg:flex-col lg:items-start lg:justify-center">
          {score !== null ? (
            <NotaCirculada
              valor={String(score)}
              descricao={`Nota geral: ${score} de 100`}
              className="-ml-2 text-[6rem] lg:text-[7rem]"
            />
          ) : null}
          <p className="caneta text-[1.75rem] font-bold leading-tight">
            {score !== null ? getScoreMessage(score) : "Sem nota geral"}
            {score !== null && (
              <span className="block text-xl font-normal">de 0 a 100</span>
            )}
          </p>
        </div>
      )}
    </div>
  );
};

function Dado({ termo, valor }: { termo: string; valor: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[0.9375rem] text-lapis">{termo}</dt>
      <dd className="font-bold [overflow-wrap:anywhere]">{valor}</dd>
    </div>
  );
}
