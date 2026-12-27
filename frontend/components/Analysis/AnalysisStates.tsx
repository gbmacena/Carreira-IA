import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Xis } from "@/components/papel/Caneta";
import { AnalysisData } from "@/types/analysis";

export const ProcessingState = ({ analysis }: { analysis: AnalysisData }) => {
  const reading = analysis.status === "PROCESSING";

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
      <ul aria-hidden="true" className="mt-10 max-w-3xl">
        {["Formatação", "Clareza", "Experiência", "Habilidades", "Impacto"].map(
          (criterion, i) => (
            <li
              key={criterion}
              className="flex items-end gap-5 pb-4 text-lg font-bold text-lapis"
            >
              <span className="w-32 shrink-0">{criterion}</span>
              <span className="relative mb-1.5 h-[3px] flex-1">
                <span className="absolute inset-x-0 bottom-0 border-b border-linha" />
                {reading && (
                  <span
                    className="lendo absolute inset-0 origin-left rounded-full bg-caneta"
                    style={{ animationDelay: `${i * 240}ms` }}
                  />
                )}
              </span>
            </li>
          ),
        )}
      </ul>
      <Button asChild variant="outline" className="mt-8">
        <Link href="/dashboard">Voltar às análises</Link>
      </Button>
    </div>
  );
};

interface FailedStateProps {
  analysis?: AnalysisData;
}

export const FailedState = ({ analysis }: FailedStateProps) => {
  let errorMessage =
    analysis?.errorMessage ||
    "Houve um erro ao processar sua análise. Tente novamente.";

  try {
    const errorObj = JSON.parse(errorMessage);
    if (errorObj.error) {
      errorMessage =
        errorObj.error.message || errorObj.error.code || errorMessage;
    }
  } catch {}

  errorMessage = errorMessage.replace(/[{}"\[\]]/g, "").substring(0, 200);

  let errorTitle = "A análise parou no meio";
  let errorDetails = errorMessage;

  if (
    errorMessage.includes("Limite") ||
    errorMessage.includes("limite") ||
    errorMessage.includes("token") ||
    errorMessage.includes("quota") ||
    errorMessage.includes("autenticação") ||
    errorMessage.includes("API") ||
    errorMessage.includes("free tier")
  ) {
    errorTitle = "As análises de hoje acabaram";
    errorDetails =
      "O serviço de IA que usamos tem um limite diário e ele foi atingido. O limite volta à meia-noite. Envie o currículo de novo amanhã.";
  } else if (errorMessage.includes("PDF") || errorMessage.includes("arquivo")) {
    errorTitle = "Não deu para ler este PDF";
    errorDetails =
      "O arquivo pode estar corrompido ou ser uma imagem escaneada. Abra o PDF e tente selecionar o texto: se não der, exporte de novo pelo editor em que você escreveu o currículo.";
  } else if (
    errorMessage.includes("conexão") ||
    errorMessage.includes("network") ||
    errorMessage.includes("timeout")
  ) {
    errorTitle = "O serviço de IA não respondeu";
    errorDetails =
      "A conexão caiu durante a leitura. Aguarde alguns minutos e envie o currículo de novo.";
  }

  return (
    <div className="px-margem py-12 lg:py-16">
      <h2 className="titulo-secao flex items-start gap-4">
        <Xis className="h-10 w-10 lg:h-12 lg:w-12" />
        {errorTitle}
      </h2>
      <p className="caneta mt-6 max-w-[52ch] text-[1.5rem] [overflow-wrap:anywhere]">
        {errorDetails}
      </p>
      <Button asChild className="mt-9">
        <Link href="/dashboard">Voltar e enviar de novo</Link>
      </Button>
    </div>
  );
};
