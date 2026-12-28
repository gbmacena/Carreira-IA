import { AnalysisData } from "@/types/analysis";
import { Regua } from "@/components/papel/Caneta";

export const ATSScore = ({ analysis }: { analysis: AnalysisData }) => {
  if (analysis.atsScore == null) return null;

  const score = Math.round(analysis.atsScore);

  return (
    <section aria-labelledby="titulo-ats" className="linha-folha">
      <div>
        <h2
          id="titulo-ats"
          className="text-2xl font-extrabold leading-tight tracking-[-0.02em]"
        >
          Triagem automática (ATS)
        </h2>
        <p className="mt-3 max-w-[62ch]">
          ATS é o programa que muitas empresas usam para filtrar currículos antes
          de uma pessoa ler. Esta nota estima se o seu passaria, pela
          formatação, pela estrutura e pelas palavras-chave.
        </p>
      </div>
      <div className="flex flex-col justify-center">
        <p className="caneta text-5xl font-bold leading-none">
          {score}
          <span className="sr-only"> de 100</span>
        </p>
        <div className="mt-2">
          <Regua valor={score} />
        </div>
        <p className="caneta mt-2 leading-snug">Não entra na nota geral.</p>
      </div>
    </section>
  );
};
