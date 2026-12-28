import { useRef, useState } from "react";
import Link from "next/link";
import { Analysis } from "@/types";
import { Frase, NotaDaFrase } from "@/components/papel/Frase";
import { FRASES } from "@/constants/frases";
import { RESUME_LABELS, STATUS_LABELS } from "@/constants";
import { describeFailure } from "@/utils/errors";
import { formatDate, formatLevel } from "@/utils/format";
import { Button } from "@/components/ui/button";
import { Dialogo } from "@/components/ui/dialog";
import { ErroCaneta, Visto, Xis } from "@/components/papel/Caneta";

interface AnalysisHistoryProps {
  analyses: Analysis[];
  loaded: boolean;
  error: boolean;
  onRetry: () => void;
  onDelete: (analysisId: string) => Promise<void>;
}

export default function AnalysisHistory({
  analyses,
  loaded,
  error,
  onRetry,
  onDelete,
}: AnalysisHistoryProps) {
  const [toDelete, setToDelete] = useState<Analysis | null>(null);
  const [failed, setFailed] = useState<Analysis | null>(null);

  return (
    <section aria-labelledby="titulo-historico" className="folha">
      <h2
        id="titulo-historico"
        tabIndex={-1}
        className="border-b px-6 pb-5 pt-8 text-2xl font-extrabold leading-tight tracking-[-0.02em] sm:px-9 sm:pt-10"
      >
        Suas análises
      </h2>

      {error && (
        <div className="border-b px-6 py-6 sm:px-9">
          <ErroCaneta>
            {loaded
              ? "A lista não atualizou. O que aparece aqui pode estar atrasado."
              : "Não foi possível carregar suas análises."}
          </ErroCaneta>
          <p className="mt-2 max-w-[55ch]">
            O servidor não respondeu como devia. Você ainda pode tentar enviar
            um currículo.
          </p>
          <Button variant="outline" onClick={onRetry} className="mt-5">
            Carregar de novo
          </Button>
        </div>
      )}

      {!loaded && !error && (
        <p role="status" className="px-6 py-10 text-lapis sm:px-9">
          Buscando suas análises...
        </p>
      )}

      {loaded && analyses.length === 0 && <EmptyState />}

      {analyses.length > 0 && (
        <ul>
          {analyses.map((analysis) => (
            <AnalysisRow
              key={analysis.id}
              analysis={analysis}
              onAskDelete={() => setToDelete(analysis)}
              onShowError={() => setFailed(analysis)}
            />
          ))}
        </ul>
      )}

      <DeleteDialog
        analysis={toDelete}
        onClose={() => setToDelete(null)}
        onDelete={onDelete}
      />
      <ErrorDialog analysis={failed} onClose={() => setFailed(null)} />
    </section>
  );
}

function EmptyState() {
  return (
    <div className="px-6 py-10 sm:px-9 sm:py-14">
      <p className="text-[clamp(1.75rem,1rem+2.6vw,3.25rem)] font-extrabold leading-[1.08] tracking-[-0.025em]">
        <Frase frase={FRASES.painelVazio} />
      </p>
      <p className="caneta mt-5 max-w-[26ch] -rotate-2 text-[clamp(1.375rem,1.1rem+1vw,1.875rem)] leading-tight">
        <NotaDaFrase frase={FRASES.painelVazio} />
      </p>
      {FRASES.painelVazio.legenda && (
        <p className="mt-6 text-[0.9375rem] text-lapis">
          {FRASES.painelVazio.legenda}
        </p>
      )}
      <p className="mt-9 max-w-[52ch]">
        Você ainda não enviou nenhum currículo. Escolha um PDF no formulário e a
        análise aparece aqui quando ficar pronta.
      </p>
    </div>
  );
}

interface AnalysisRowProps {
  analysis: Analysis;
  onAskDelete: () => void;
  onShowError: () => void;
}

function AnalysisRow({ analysis, onAskDelete, onShowError }: AnalysisRowProps) {
  const { status } = analysis;

  return (
    <li className="group relative grid border-b last:border-b-0 focus-within:bg-folha-ativa hover:bg-folha-ativa md:grid-cols-[minmax(0,1fr)_13.5rem]">
      <div className="px-6 pb-2 pt-3 sm:px-9 md:pb-4">
        <Link
          href={`/dashboard/analysis/${analysis.id}`}
          className="flex min-h-11 items-center font-bold leading-snug after:absolute after:inset-0 group-hover:underline"
        >
          <span className="min-w-0 [overflow-wrap:anywhere]">
            {analysis.fileName}
          </span>
        </Link>
        <p className="text-[0.9375rem] text-lapis">
          {formatDate(analysis.createdAt)}
        </p>
        {analysis.resumeStatus && (
          <p className="text-[0.9375rem]">
            {RESUME_LABELS[analysis.resumeStatus]}
          </p>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-4 px-6 pb-3 sm:px-9 md:flex-col md:items-start md:justify-center md:border-l md:px-6 md:py-3">
        <div>
          {status === "COMPLETED" && (
            <>
              {analysis.estimatedLevel && (
                <p className="pt-1 text-[0.9375rem] leading-snug text-lapis">
                  <span className="sr-only">{STATUS_LABELS[status]}. </span>
                  Nível estimado:
                </p>
              )}
              <p className="caneta flex items-center gap-2 leading-tight">
                <Visto />
                {analysis.estimatedLevel
                  ? formatLevel(analysis.estimatedLevel)
                  : STATUS_LABELS[status]}
              </p>
            </>
          )}
          {status === "FAILED" && (
            <p className="caneta flex items-center gap-2 leading-tight">
              <Xis />
              {STATUS_LABELS[status]}
            </p>
          )}
          {(status === "PENDING" || status === "PROCESSING") && (
            <p className="text-lapis">
              {analysis.waitingUntil
                ? "Fica pronta mais tarde"
                : `${STATUS_LABELS[status]}...`}
            </p>
          )}
        </div>
        <div className="relative z-10 -mx-2 flex">
          {status === "FAILED" && analysis.errorMessage && (
            <button
              type="button"
              onClick={onShowError}
              className="min-h-11 px-2 text-[0.9375rem] underline hover:no-underline"
            >
              Ver erro
            </button>
          )}
          <button
            type="button"
            onClick={onAskDelete}
            aria-label={`Excluir ${analysis.fileName}`}
            className="min-h-11 px-2 text-[0.9375rem] underline hover:no-underline"
          >
            Excluir
          </button>
        </div>
      </div>
    </li>
  );
}

function DeleteDialog({
  analysis,
  onClose,
  onDelete,
}: {
  analysis: Analysis | null;
  onClose: () => void;
  onDelete: (analysisId: string) => Promise<void>;
}) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState(false);
  const keepRef = useRef<HTMLButtonElement>(null);
  const deletedRef = useRef(false);

  const close = () => {
    setError(false);
    onClose();
  };

  const handleDelete = async () => {
    if (!analysis) return;
    setDeleting(true);
    setError(false);
    try {
      await onDelete(analysis.id);
      deletedRef.current = true;
      close();
    } catch {
      setError(true);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Dialogo
      aberto={analysis !== null}
      onAbertoChange={(open) => !open && !deleting && close()}
      focoInicial={keepRef}
      onCloseAutoFocus={(event) => {
        if (!deletedRef.current) return;
        // A linha sumiu junto com o botão que abriu a janela.
        event.preventDefault();
        deletedRef.current = false;
        document.getElementById("titulo-historico")?.focus();
      }}
      titulo="Excluir esta análise?"
      descricao={
        <>
          <p className="font-bold [overflow-wrap:anywhere]">
            {analysis?.fileName}
          </p>
          <p className="mt-2">
            As notas, os comentários e o currículo novo são apagados. Não dá para desfazer.
          </p>
          {error && (
            <ErroCaneta className="mt-4">
              Não foi possível excluir. Tente de novo.
            </ErroCaneta>
          )}
        </>
      }
    >
      <Button onClick={handleDelete} disabled={deleting}>
        {deleting ? "Excluindo..." : "Excluir análise"}
      </Button>
      <Button
        ref={keepRef}
        variant="outline"
        onClick={close}
        disabled={deleting}
      >
        Manter
      </Button>
    </Dialogo>
  );
}

function ErrorDialog({
  analysis,
  onClose,
}: {
  analysis: Analysis | null;
  onClose: () => void;
}) {
  const [chooseFile, setChooseFile] = useState(false);
  const failure = describeFailure(analysis?.errorMessage);

  return (
    <Dialogo
      aberto={analysis !== null}
      onAbertoChange={(open) => !open && onClose()}
      onCloseAutoFocus={(event) => {
        if (!chooseFile) return;
        event.preventDefault();
        setChooseFile(false);
        document.getElementById("file-upload")?.focus();
      }}
      titulo={failure.title}
      descricao={
        <>
          <p className="[overflow-wrap:anywhere]">{analysis?.fileName}</p>
          <p className="caneta mt-4 [overflow-wrap:anywhere]">
            {failure.details}
          </p>
          {failure.original && (
            <p className="mt-3 text-[0.9375rem] text-lapis [overflow-wrap:anywhere]">
              Mensagem do servidor: {failure.original}
            </p>
          )}
        </>
      }
    >
      <Button
        onClick={() => {
          setChooseFile(true);
          onClose();
        }}
      >
        Enviar de novo
      </Button>
      <Button variant="outline" onClick={onClose}>
        Fechar
      </Button>
    </Dialogo>
  );
}
