import { AnalysisData, Scores } from "@/types/analysis";
import { Regua } from "@/components/papel/Caneta";

const CRITERIA: { key: keyof Scores; label: string; note: string }[] = [
  {
    key: "formatacao",
    label: "Formatação",
    note: "Layout, estrutura e leitura por sistemas",
  },
  { key: "clareza", label: "Clareza", note: "Se dá para entender o que você fez" },
  {
    key: "experiencia",
    label: "Experiência",
    note: "Trajetória para o nível avaliado",
  },
  { key: "habilidades", label: "Habilidades", note: "Conhecimento técnico" },
  { key: "impacto", label: "Impacto", note: "Resultados do seu trabalho" },
];

export const DetailedScores = ({ analysis }: { analysis: AnalysisData }) => {
  const scores = analysis.scores;
  if (!scores) return null;

  const rows = CRITERIA.filter(({ key }) => scores[key] != null).map((c) => {
    const value = Number(scores[c.key]);
    return { ...c, score: Number.isNaN(value) ? 0 : Math.round(value) };
  });
  if (rows.length === 0) return null;

  const values = rows.map((row) => row.score);
  const lowest = Math.min(...values);
  const hasLowest = lowest < Math.max(...values);

  return (
    <section aria-labelledby="titulo-criterios" className="border-b lg:[background:linear-gradient(var(--linha),var(--linha))_no-repeat_calc(100%_-_var(--coluna-margem)_+_1px)_0/1px_100%]">
      <h2 id="titulo-criterios" className="sr-only">
        Notas por critério
      </h2>
      <ul className="lg:py-6">
        {rows.map((row) => (
          <li
            key={row.key}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 px-margem py-4 lg:grid-cols-[17rem_minmax(0,1fr)_var(--coluna-margem)] lg:gap-x-0 lg:py-3 lg:pr-0"
          >
            <div>
              <h3 className="text-xl font-extrabold leading-snug">
                {row.label}
              </h3>
              <p className="text-[0.9375rem] leading-snug text-lapis">
                {row.note}
              </p>
            </div>
            <div className="order-last col-span-2 mt-2 lg:order-none lg:col-span-1 lg:mt-0 lg:pr-10">
              <Regua valor={row.score} />
            </div>
            <p className="caneta flex items-center gap-4 leading-tight lg:pl-8">
              <span className="text-[2.5rem] font-bold leading-none">
                {row.score}
                <span className="sr-only"> de 100</span>
              </span>
              {hasLowest && row.score === lowest && (
                <span className="order-first lg:order-none">a mais baixa</span>
              )}
            </p>
          </li>
        ))}
      </ul>
      <p className="px-margem pb-7 lg:w-[calc(100%-var(--coluna-margem))] text-[0.9375rem] text-lapis">
        O peso de cada critério na nota geral muda conforme o nível que você
        marcou.
      </p>
    </section>
  );
};
