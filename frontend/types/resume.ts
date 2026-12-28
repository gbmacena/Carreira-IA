export type ResumeStatus =
  | "QUESTIONS"
  | "QUEUED"
  | "PROCESSING"
  | "READY"
  | "FAILED";

export type ResumeTemplate = "CLASSIC" | "COMPACT" | "DETAILED";
export type ItemDecision = "PENDING" | "ACCEPTED" | "REJECTED" | "EDITED";
export type QuestionKind =
  | "QUANTITY"
  | "RESULT"
  | "ROLE"
  | "TOOL"
  | "DEADLINE";

export interface ResumeLink {
  label: string;
  url: string;
}

export interface ResumeContact {
  name: string | null;
  title: string | null;
  city: string | null;
  email: string | null;
  phone: string | null;
  links: ResumeLink[];
}

export interface ResumeItem {
  id: string;
  originalText: string;
  suggestedText: string | null;
  /** Regra que recusou a sugestão da IA. */
  blockReason: string | null;
  decision: ItemDecision;
  editedText: string | null;
}

export interface ResumeQuestion {
  id: string;
  itemId: string;
  kind: QuestionKind;
  text: string;
  answer: string | null;
}

export interface ResumeSection {
  type: string;
  title: string | null;
  entries: {
    org: string | null;
    role: string | null;
    items: { text: string; itemId: string | null }[];
  }[];
}

export interface Resume {
  status: ResumeStatus;
  template: ResumeTemplate;
  waitingUntil: string | null;
  errorMessage: string | null;
  contact: ResumeContact;
  sections: ResumeSection[];
  items: ResumeItem[];
  questions: ResumeQuestion[];
}
