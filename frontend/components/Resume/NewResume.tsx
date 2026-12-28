import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ErroCaneta, TracoLendo, Xis } from "@/components/papel/Caneta";
import { Button } from "@/components/ui/button";
import { ResumeActions } from "@/hooks/useResume";
import { AnalysisData, Resume } from "@/types";
import { requestErrorMessage } from "@/utils/errors";
import { downloadFile } from "@/utils/files";
import { BeforeAfter } from "./BeforeAfter";
import { Download } from "./Download";
import { Questions } from "./Questions";

const TITLE_ID = "titulo-curriculo";

interface NewResumeProps {
  analysis: AnalysisData;
  actions: ResumeActions;
}

/** Perguntas, antes e depois, e o PDF novo. */
export function NewResume({ analysis, actions }: NewResumeProps) {
  if (!analysis.resume) {
    return (
      <div className="folha px-margem py-10 lg:py-14">
        <h2 className="titulo-secao">Seu currículo novo</h2>
        <p className="mt-4 max-w-[58ch]">
          Esta análise é de antes do currículo novo. Envie o currículo de novo
          para gerar a versão nova.
        </p>
        <Button asChild className="mt-8">
          <Link href="/dashboard">Enviar de novo</Link>
        </Button>
      </div>
    );
  }
  return <ResumeSteps analysis={analysis} actions={actions} />;
}

function ResumeSteps({ analysis, actions }: NewResumeProps) {
  const { resume, error, load, rewrite } = actions;
  const sent = useRef(false);
  const wasOnTitle =
    typeof document !== "undefined" && document.activeElement?.id === TITLE_ID;

  // A folha troca de conteúdo no envio e no fim da reescrita. O foco vai para o
  // título novo, a não ser que a pessoa já esteja em outro lugar da página.
  useEffect(() => {
    if (!sent.current && !wasOnTitle) return;
    sent.current = false;
    document.getElementById(TITLE_ID)?.focus();
    // `wasOnTitle` é de antes da troca: só vale quando a situação muda.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resume?.status]);

  if (!resume) {
    return (
      <div className="folha px-margem py-10 lg:py-14">
        {error ? (
          <>
            <ErroCaneta>O currículo novo não carregou.</ErroCaneta>
            <Button variant="outline" onClick={load} className="mt-5">
              Carregar de novo
            </Button>
          </>
        ) : (
          <p role="status" className="text-lapis">
            Abrindo o currículo...
          </p>
        )}
      </div>
    );
  }

  const send = async (answers: { questionId: string; text: string }[]) => {
    sent.current = true;
    try {
      await rewrite(answers);
    } catch (err) {
      sent.current = false;
      throw err;
    }
  };
  const keywords = analysis.jobMatch?.missingKeywords;

  return (
    <div className="space-y-6">
      <div className="folha">
        {resume.status === "QUESTIONS" && (
          <Questions
            analysisId={analysis.id}
            resume={resume}
            missingKeywords={Array.isArray(keywords) ? keywords : []}
            onSend={send}
          />
        )}
        {(resume.status === "QUEUED" || resume.status === "PROCESSING") && (
          <Rewriting resume={resume} />
        )}
        {resume.status === "FAILED" && (
          <Failed
            resume={resume}
            createPdf={actions.createPdf}
            onRetry={() => send([])}
          />
        )}
        {resume.status === "READY" && (
          <BeforeAfter
            resume={resume}
            decide={actions.decide}
            acceptAll={actions.acceptAll}
          />
        )}
      </div>
      {resume.status === "READY" && (
        <div className="folha">
          <Download resume={resume} actions={actions} />
        </div>
      )}
    </div>
  );
}

function Rewriting({ resume }: { resume: Resume }) {
  const isWaiting = Boolean(resume.waitingUntil);
  return (
    <div className="px-margem py-12 lg:py-16">
      <div role="status">
        <h2 id="titulo-curriculo" tabIndex={-1} className="titulo-secao">
          {isWaiting ? "Muita gente usando agora" : "Reescrevendo os trechos"}
        </h2>
        <p className="mt-4 max-w-[58ch]">
          {isWaiting
            ? "Seu currículo fica pronto mais tarde. Suas respostas estão salvas. Pode fechar esta página e voltar depois."
            : "Costuma levar até um minuto, e mais em horário cheio. Esta página se atualiza sozinha, e você pode sair e voltar depois."}
        </p>
      </div>
      {!isWaiting && <TracoLendo className="mt-9 w-full max-w-md" />}
    </div>
  );
}

function Failed({
  resume,
  createPdf,
  onRetry,
}: {
  resume: Resume;
  createPdf: ResumeActions["createPdf"];
  onRetry: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const isBlocked = /filtro de segurança/i.test(resume.errorMessage ?? "");

  const run = async (action: () => Promise<void>, fallback: string) => {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (err) {
      setError(requestErrorMessage(err, fallback));
    } finally {
      setBusy(false);
    }
  };
  const download = async () => {
    const { file, name } = await createPdf(resume.template);
    downloadFile(file, name);
  };

  return (
    <div className="px-margem py-12 lg:py-16">
      <h2
        id="titulo-curriculo"
        tabIndex={-1}
        className="titulo-secao flex items-start gap-4"
      >
        <Xis className="h-10 w-10 lg:h-12 lg:w-12" />A reescrita não terminou
      </h2>
      <p className="mt-6 max-w-[58ch]">
        {isBlocked
          ? "O filtro de segurança da IA recusou o texto. Você ainda pode baixar o currículo com as frases originais."
          : "Suas respostas estão salvas, e tentar de novo não gasta outro currículo."}
      </p>
      <div className="mt-9 flex flex-wrap gap-3">
        <Button
          disabled={busy}
          onClick={() => run(onRetry, "O pedido não foi enviado. Tente de novo.")}
        >
          Tentar de novo
        </Button>
        <Button
          variant="outline"
          disabled={busy}
          onClick={() => run(download, "O PDF não foi gerado. Tente de novo.")}
        >
          Baixar com as frases originais
        </Button>
      </div>
      {error && <ErroCaneta className="mt-4">{error}</ErroCaneta>}
    </div>
  );
}
