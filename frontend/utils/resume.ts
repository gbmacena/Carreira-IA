import { Resume, ResumeItem } from "@/types";

/** Regras de backend/src/resume/facts/guard.ts, para quem lê. */
const BLOCK_REASONS: Record<string, string> = {
  NUMBER: "a sugestão trazia um número que você não escreveu.",
  HEDGE: "a sugestão tirava o “até” ou o “cerca de” do seu número.",
  QUANTITY: "a sugestão falava em uma quantidade que você não informou.",
  NAME: "a sugestão citava um nome ou uma ferramenta que você não escreveu.",
  ROLE: "a sugestão mudava o seu papel.",
  RESULT: "a sugestão citava um resultado que você não contou.",
  PRAISE: "a sugestão trazia um elogio no lugar de um fato.",
  MISSING: "a sugestão deixava de fora um dado seu.",
  TENSE: "a sugestão trocava o tempo do verbo: passado por presente, ou o contrário.",
  SPELLING: "a sugestão tinha uma palavra escrita errada.",
};

export const blockReason = (rule: string): string =>
  BLOCK_REASONS[rule] ?? "a sugestão fugia do que você escreveu.";

export interface ItemGroup {
  title: string;
  items: ResumeItem[];
}

export const answerOf = ({ questions }: Resume, itemId: string) =>
  questions.find((question) => question.itemId === itemId)?.answer || null;

/**
 * O que a pessoa tem para ver, por emprego ou projeto: trecho com sugestão, com
 * sugestão recusada ou com resposta. Se não há nenhum, vêm todos, para editar.
 */
export function groupItems(resume: Resume): ItemGroup[] {
  const { sections, items } = resume;
  const relevant = items.filter(
    ({ id, suggestedText, blockReason, editedText }) =>
      suggestedText || blockReason || editedText || answerOf(resume, id),
  );
  const byId = new Map(
    (relevant.length > 0 ? relevant : items).map((item) => [item.id, item]),
  );
  return sections.flatMap((section) =>
    section.entries
      .map(({ org, role, items: pieces }) => ({
        title: [org, role].filter(Boolean).join(" · ") || section.title || "",
        items: pieces
          .map(({ itemId }) => (itemId ? byId.get(itemId) : undefined))
          .filter((item): item is ResumeItem => !!item),
      }))
      .filter((group) => group.items.length > 0),
  );
}

/** Nome do emprego ou projeto de um trecho. */
export function placeOf({ sections }: Resume, itemId: string): string {
  for (const section of sections) {
    for (const { org, role, items } of section.entries) {
      if (items.some((piece) => piece.itemId === itemId)) {
        return [org, role].filter(Boolean).join(" · ") || section.title || "";
      }
    }
  }
  return "";
}

export const listWords = (words: string[]): string =>
  words.length < 2
    ? words.join("")
    : `${words.slice(0, -1).join(", ")} e ${words[words.length - 1]}`;
