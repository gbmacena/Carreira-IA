import { Resume, ResumeItem } from '@prisma/client';
import {
  Phrase,
  PrintedContact,
  ResumeContent,
} from '../../resume/resume-content';
import { StoredSection } from '../../resume/structure/resume-structure';

/** Só entra o que a pessoa aceitou ou escreveu. No resto, vale o original. */
export function finalContent(
  resume: Resume & { items: ResumeItem[] },
): ResumeContent {
  const items = new Map(resume.items.map((item) => [item.id, item]));
  const phrase = (text: string, itemId: string | null): Phrase => {
    const item = items.get(itemId);
    const strong = (item?.strong as string[]) ?? undefined;
    switch (item?.decision) {
      case 'ACCEPTED':
        return { text: item.suggestedText ?? text, strong };
      case 'EDITED':
        return {
          text: item.editedText ?? text,
          strong: strong?.filter((part) => item.editedText?.includes(part)),
        };
      default:
        return { text };
    }
  };

  const sections = resume.structure as unknown as StoredSection[];
  return {
    contact: resume.contact as unknown as PrintedContact,
    sections: sections.map((section) => ({
      ...section,
      entries: section.entries.map((entry) => ({
        ...entry,
        items: entry.items.map(({ text, itemId }) => phrase(text, itemId)),
      })),
    })),
  };
}
