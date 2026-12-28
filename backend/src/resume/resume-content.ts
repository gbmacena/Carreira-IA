export const SECTION_TYPES = [
  'PROFILE',
  'EXPERIENCE',
  'PROJECTS',
  'SKILLS',
  'EDUCATION',
  'COURSES',
  'LANGUAGES',
  'OTHER',
] as const;
export type SectionType = (typeof SECTION_TYPES)[number];

export interface ResumeLink {
  label: string;
  url: string;
}

/** O topo do currículo. A pessoa pode corrigir na tela. */
export interface PrintedContact {
  name: string | null;
  title: string | null;
  city: string | null;
  email: string | null;
  phone: string | null;
  links: ResumeLink[];
}

export interface Phrase {
  text: string;
  /** Pedaços da frase em negrito. Sem isso, o destaque vai para os números. */
  strong?: string[];
}

/** Um emprego, projeto ou curso. Seção corrida tem um só, sem cabeçalho. */
export interface ResumeEntry<Item = Phrase> {
  org: string | null;
  role: string | null;
  period: string | null;
  /** O que o cabeçalho traz além dos três. */
  detail: string | null;
  items: Item[];
}

export interface ResumeSection<Item = Phrase> {
  type: SectionType;
  /** Como a pessoa escreveu. */
  title: string | null;
  entries: ResumeEntry<Item>[];
}

export interface ResumeContent {
  contact: PrintedContact;
  sections: ResumeSection[];
}
