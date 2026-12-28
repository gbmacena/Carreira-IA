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
};

export const blockReason = (rule: string): string =>
  BLOCK_REASONS[rule] ?? "a sugestão fugia do que você escreveu.";

export interface ItemGroup {
  title: string;
  items: ResumeItem[];
}

/** Trechos com sugestão, ou com sugestão recusada, por emprego ou projeto. */
export function groupItems({ sections, items }: Resume): ItemGroup[] {
  const byId = new Map(items.map((item) => [item.id, item]));
  return sections.flatMap((section) =>
    section.entries
      .map(({ org, role, items: pieces }) => ({
        title: [org, role].filter(Boolean).join(" · ") || section.title || "",
        items: pieces
          .map(({ itemId }) => (itemId ? byId.get(itemId) : undefined))
          .filter(
            (item): item is ResumeItem =>
              !!item && !!(item.suggestedText || item.blockReason),
          ),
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
