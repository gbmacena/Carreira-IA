import Link from "next/link";
import { Button } from "@/components/ui/button";
import { TracoLendo, Xis } from "@/components/papel/Caneta";
import { AnalysisData } from "@/types/analysis";
import { describeFailure } from "@/utils/errors";

export const ProcessingState = ({ analysis }: { analysis: AnalysisData }) => {
  const reading = analysis.status === "PROCESSING";

  if (analysis.waitingUntil) {
    return (
      <div className="px-margem py-12 lg:py-16">
        <div role="status">
          <h2 className="titulo-secao">Muita gente usando agora</h2>
          <p className="mt-4 max-w-[58ch]">
            Seu currículo fica pronto mais tarde. Ele já está na fila, e você
            não precisa enviar de novo. Pode fechar esta página e voltar depois.
          </p>
        </div>
        <Button asChild variant="outline" className="mt-9">
          <Link href="/dashboard">Voltar às análises</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="px-margem py-12 lg:py-16">
      <div role="status">
        <h2 className="titulo-secao">
          {reading ? "Lendo o seu currículo" : "Na fila para leitura"}
        </h2>
        <p className="mt-4 max-w-[58ch]">
          {reading
            ? "A IA está avaliando o texto e escrevendo os comentários."
            : "A leitura começa assim que chegar a sua vez."}{" "}
          Pode levar alguns minutos. Esta página se atualiza sozinha, e você pode
          sair e voltar depois.
        </p>
      </div>
      {reading && <TracoLendo className="mt-9 w-full max-w-md" />}
      <Button asChild variant="outline" className="mt-9">
        <Link href="/dashboard">Voltar às análises</Link>
      </Button>
    </div>
  );
};

interface FailedStateProps {
  analysis?: AnalysisData;
}

export const FailedState = ({ analysis }: FailedStateProps) => {
  const failure = describeFailure(analysis?.errorMessage);

  return (
    <div className="px-margem py-12 lg:py-16">
      <h2 className="titulo-secao flex items-start gap-4">
        <Xis className="h-10 w-10 lg:h-12 lg:w-12" />
        {failure.title}
      </h2>
      <p className="caneta mt-6 max-w-[52ch] text-[1.5rem] [overflow-wrap:anywhere]">
        {failure.details}
      </p>
      {failure.original && (
        <p className="mt-4 max-w-[62ch] text-[0.9375rem] text-lapis [overflow-wrap:anywhere]">
          Mensagem do servidor: {failure.original}
        </p>
      )}
      <Button asChild className="mt-9">
        <Link href="/dashboard">Voltar e enviar de novo</Link>
      </Button>
    </div>
  );
};
