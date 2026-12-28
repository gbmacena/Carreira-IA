import { Resume } from "@/types";

/** O que falta no currículo novo, que fica bem abaixo da nota. */
function noticeOf({ status, questions }: Resume): [text: string, link: string] {
  const count = questions.length;
  switch (status) {
    case "QUESTIONS":
      if (count === 0) {
        return ["Seu currículo novo já pode ser gerado.", "Ir para lá"];
      }
      return [
        count === 1
          ? "Falta responder 1 pergunta para o currículo novo."
          : `Faltam ${count} perguntas para o currículo novo.`,
        "Responder",
      ];
    case "READY":
      return ["O antes e depois está pronto.", "Conferir as frases"];
    case "FAILED":
      return ["A reescrita não terminou.", "Ver o que fazer"];
    default:
      return ["A IA está reescrevendo os trechos.", "Acompanhar"];
  }
}

export function ResumeNotice({ resume }: { resume: Resume }) {
  const [text, link] = noticeOf(resume);
  return (
    <div className="flex flex-wrap items-center gap-x-5 border-b bg-folha-ativa px-margem py-2">
      <p role="status" className="font-bold">
        {text}
      </p>
      <a
        href="#titulo-curriculo"
        className="inline-flex min-h-11 items-center underline hover:no-underline"
      >
        {link}
      </a>
    </div>
  );
}
