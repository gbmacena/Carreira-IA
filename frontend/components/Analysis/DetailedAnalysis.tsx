import { AnalysisData, SectionFeedback } from "@/types/analysis";
import { Insercao, NotaCirculada, Visto, Xis } from "@/components/papel/Caneta";

const SECTIONS: { key: keyof SectionFeedback; label: string }[] = [
  { key: "resumoProfissional", label: "Resumo profissional" },
  { key: "experiencias", label: "Experiências" },
  { key: "habilidades", label: "Habilidades" },
  { key: "organizacaoGeral", label: "Organização geral" },
];

// Análise antiga pode ter vindo da IA fora do formato.
const textList = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((item) => typeof item === "string") : [];

export const DetailedAnalysis = ({ analysis }: { analysis: AnalysisData }) => {
  const { generalSummary, sectionFeedback, jobMatch } = analysis;
  const strengths = textList(analysis.strengths);
  const weaknesses = textList(analysis.weaknesses);
  const suggestions = textList(analysis.suggestions);
  const sections = SECTIONS.filter(({ key }) => sectionFeedback?.[key]);

  return (
    <div className="space-y-6">
      {(generalSummary || strengths.length > 0 || weaknesses.length > 0) && (
        <div className="folha px-margem py-10 lg:py-14">
          {generalSummary && (
            <section>
              <h2 className="titulo-secao">Resumo da análise</h2>
              <p className="mt-4 max-w-[68ch] whitespace-pre-line text-lg">
                {generalSummary}
              </p>
            </section>
          )}
          {(strengths.length > 0 || weaknesses.length > 0) && (
            <div className="mt-10 grid gap-10 border-t pt-9 first:mt-0 first:border-t-0 first:pt-0 lg:grid-cols-2 lg:gap-16">
              <MarkedList title="Pontos fortes" items={strengths} mark={<Visto />} />
              <MarkedList title="O que melhorar" items={weaknesses} mark={<Xis />} />
            </div>
          )}
        </div>
      )}

      {sections.length > 0 && (
        <section aria-labelledby="titulo-secoes" className="folha">
          <h2
            id="titulo-secoes"
            className="titulo-secao border-b px-margem pb-7 pt-10 lg:pt-14"
          >
            Comentários por seção
          </h2>
          {sections.map(({ key, label }) => (
            <div
              key={key}
              className="grid gap-2 border-b px-margem py-6 last:border-b-0 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-0 lg:py-0"
            >
              <h3 className="text-xl font-extrabold leading-snug lg:py-7">
                {label}
              </h3>
              <p className="caneta max-w-[66ch] whitespace-pre-line lg:border-l lg:py-7 lg:pl-8">
                {sectionFeedback?.[key]}
              </p>
            </div>
          ))}
        </section>
      )}

      {suggestions.length > 0 && (
        <section
          aria-labelledby="titulo-sugestoes"
          className="folha px-margem py-10 lg:py-14"
        >
          <h2 id="titulo-sugestoes" className="titulo-secao">
            O que mudar
          </h2>
          <ol className="mt-7 max-w-[56rem]">
            {suggestions.map((suggestion, index) => (
              <li
                key={index}
                className="grid grid-cols-[2.75rem_minmax(0,1fr)] items-baseline border-t py-5 text-lg last:pb-0"
              >
                <span
                  aria-hidden="true"
                  className="font-caneta text-3xl font-bold leading-none text-caneta"
                >
                  {index + 1}
                </span>
                <span>{suggestion}</span>
              </li>
            ))}
          </ol>
        </section>
      )}

      {jobMatch && <JobMatchSheet jobMatch={jobMatch} />}
    </div>
  );
};

function JobMatchSheet({
  jobMatch,
}: {
  jobMatch: NonNullable<AnalysisData["jobMatch"]>;
}) {
  const gaps = textList(jobMatch.mainGaps);
  const keywords = textList(jobMatch.missingKeywords);
  const suggestions = textList(jobMatch.suggestions);
  const adherence = jobMatch.adherencePercentage;

  return (
    <section aria-labelledby="titulo-vaga" className="folha">
      <div className="linha-folha border-b">
        <div>
          <h2 id="titulo-vaga" className="titulo-secao">
            Comparação com a vaga
          </h2>
          <p className="mt-3 max-w-[60ch]">
            Quanto do que o anúncio pede aparece no seu currículo.
          </p>
        </div>
        {adherence != null && (
          <div className="flex items-center gap-4">
            <NotaCirculada
              valor={String(Math.round(adherence))}
              sufixo="%"
              descricao={`Aderência à vaga: ${Math.round(adherence)}%`}
              className="-ml-2 text-6xl"
            />
            <span aria-hidden="true" className="caneta leading-tight">
              de aderência
            </span>
          </div>
        )}
      </div>
      <div className="grid gap-10 px-margem py-10 empty:hidden lg:grid-cols-2 lg:gap-16 lg:py-12">
        <MarkedList title="Principais lacunas" items={gaps} mark={<Xis />} />
        <MarkedList
          title="Como se aproximar da vaga"
          items={suggestions}
          mark={<Insercao className="mt-0.5" />}
        />
        {keywords.length > 0 && (
          <div className="lg:col-span-2">
            <h3 className="text-xl font-extrabold leading-snug">
              Palavras do anúncio que faltam no currículo
            </h3>
            <ul className="caneta mt-4 flex flex-wrap gap-x-8 gap-y-2 text-[1.625rem] font-bold leading-snug">
              {keywords.map((keyword, index) => (
                <li key={index} className="flex items-center gap-2">
                  <Insercao />
                  {keyword}
                </li>
              ))}
            </ul>
            <p className="mt-4 max-w-[60ch] text-[0.9375rem] text-lapis">
              Inclua só o que você conhece de verdade.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}

function MarkedList({
  title,
  items,
  mark,
}: {
  title: string;
  items: string[];
  mark: React.ReactNode;
}) {
  if (items.length === 0) return null;

  return (
    <section>
      <h3 className="text-xl font-extrabold leading-snug">{title}</h3>
      <ul className="mt-4 space-y-4">
        {items.map((item, index) => (
          <li key={index} className="flex gap-3">
            {mark}
            <span className="min-w-0 [overflow-wrap:anywhere]">{item}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
