import { useState } from "react";
import { ErroCaneta } from "@/components/papel/Caneta";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { QuestionKind, Resume } from "@/types";
import { clearDraft, readDraft, saveDraft } from "@/utils/drafts";
import { requestErrorMessage } from "@/utils/errors";
import { listWords, placeOf } from "@/utils/resume";

const HINTS: Record<QuestionKind, string> = {
  QUANTITY: "Se não souber o número exato, escreva “cerca de”.",
  RESULT: "Conte o que mudou depois do seu trabalho.",
  ROLE: "Conte a parte que ficou com você.",
  TOOL: "Cite só o que você usou nesse trabalho.",
  DEADLINE: "Pode ser em dias, meses ou anos.",
};

interface QuestionsProps {
  analysisId: string;
  resume: Resume;
  /** Palavras da vaga que não estão no currículo. */
  missingKeywords: string[];
  onSend: (answers: { questionId: string; text: string }[]) => Promise<void>;
}

export function Questions({
  analysisId,
  resume,
  missingKeywords,
  onSend,
}: QuestionsProps) {
  const { questions, items } = resume;
  const [answers, setAnswers] = useState(() => readDraft(analysisId));
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const change = (id: string, text: string) => {
    const next = { ...answers, [id]: text };
    setAnswers(next);
    saveDraft(analysisId, next);
  };

  const send = async (event: React.FormEvent) => {
    event.preventDefault();
    if (sending) return;
    setSending(true);
    setError("");
    try {
      await onSend(
        questions
          .map(({ id }) => ({ questionId: id, text: answers[id]?.trim() ?? "" }))
          .filter(({ text }) => text),
      );
      clearDraft(analysisId);
    } catch (err) {
      setError(
        requestErrorMessage(err, "As respostas não foram enviadas. Tente de novo."),
      );
      setSending(false);
    }
  };

  return (
    <form onSubmit={send}>
      <div className="border-b px-margem py-9">
        <h2 id="titulo-curriculo" tabIndex={-1} className="titulo-secao">
          {questions.length > 0
            ? "Faltam alguns dados"
            : "Seu currículo já traz os dados principais"}
        </h2>
        <p className="mt-4 max-w-[60ch]">
          {questions.length > 0
            ? "Responda o que souber e pule o resto. O que você contar entra no currículo novo. Sem resposta, só a escrita melhora."
            : "Não há nada para responder. A IA melhora só a escrita, e você confere cada frase antes de baixar."}
        </p>
      </div>

      {questions.map((question, index) => {
        const original = items.find(({ id }) => id === question.itemId);
        const place = placeOf(resume, question.itemId);
        const field = `resposta-${question.id}`;
        return (
          <div key={question.id} className="linha-folha border-b">
            <div>
              <p className="text-[0.9375rem] text-lapis">
                Pergunta {index + 1} de {questions.length}
              </p>
              <Label
                htmlFor={field}
                className="mt-1 block max-w-[48ch] text-xl font-extrabold leading-snug"
              >
                {question.text}
              </Label>
              <Textarea
                id={field}
                rows={2}
                maxLength={300}
                value={answers[question.id] ?? ""}
                onChange={(event) => change(question.id, event.target.value)}
                aria-describedby={`${field}-ajuda`}
                className="mt-4 min-h-[5.25rem] max-w-[44rem]"
              />
              <p
                id={`${field}-ajuda`}
                className="mt-1.5 text-[0.9375rem] text-lapis"
              >
                {HINTS[question.kind]}
              </p>
            </div>
            <div>
              <p className="text-[0.9375rem] text-lapis">
                {place ? `No seu currículo, em ${place}:` : "No seu currículo:"}
              </p>
              <p className="mt-1 [overflow-wrap:anywhere]">
                {original?.originalText}
              </p>
            </div>
          </div>
        );
      })}

      <div className="px-margem py-9">
        {questions.length > 0 && missingKeywords.length > 0 && (
          <p className="mb-6 max-w-[60ch]">
            A vaga cita {listWords(missingKeywords)}. Só cite se você usou.
          </p>
        )}
        <Button type="submit" disabled={sending}>
          {sending ? "Enviando..." : "Gerar meu currículo"}
        </Button>
        {error && <ErroCaneta className="mt-4">{error}</ErroCaneta>}
      </div>
    </form>
  );
}
