"use client";

import { useParams } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import LoadingSpinner from "@/components/LoadingSpinner";
import { Xis } from "@/components/papel/Caneta";
import { Topo } from "@/components/papel/Topo";

import { useAnalysisDetail } from "@/hooks/useAnalysisDetail";
import { useResume } from "@/hooks/useResume";

import { AnalysisHeader } from "@/components/Analysis/AnalysisHeader";
import {
  ProcessingState,
  FailedState,
} from "@/components/Analysis/AnalysisStates";
import { ATSScore } from "@/components/Analysis/ATSScore";
import { DetailedScores } from "@/components/Analysis/DetailedScores";
import { ToggleDetailsButton } from "@/components/Analysis/ToggleDetailsButton";
import ProtectedRoute from "@/components/ProtectedRoute";
import { DetailedAnalysis } from "@/components/Analysis/DetailedAnalysis";
import { NewResume } from "@/components/Resume/NewResume";
import { ResumeNotice } from "@/components/Resume/ResumeNotice";
import { LevelDiscrepancyAlert } from "@/components/Analysis/LevelDiscrepancyAlert";

export default function AnalysisDetailPage() {
  return (
    <ProtectedRoute>
      <AnalysisDetail />
    </ProtectedRoute>
  );
}

function AnalysisDetail() {
  const params = useParams();
  const {
    analysis,
    loading,
    showDetails,
    setShowDetails,
    isProcessing,
    isCompleted,
    isFailed,
  } = useAnalysisDetail(params.id);

  const resumeActions = useResume(analysis?.resume ? analysis.id : null);
  const { resume } = resumeActions;

  // A consulta a cada 3 s também liga `loading`; a folha só some na primeira.
  if (loading && !analysis) {
    return <LoadingSpinner mensagem="Abrindo a análise..." />;
  }

  return (
    <>
      <Topo destino="/dashboard">
        <Link
          href="/dashboard"
          className="inline-flex min-h-11 items-center whitespace-nowrap font-bold sm:px-2 underline hover:no-underline"
        >
          Suas análises
        </Link>
      </Topo>

      <main className="mx-auto max-w-[84rem] px-3 pb-16 sm:px-8">
        {!analysis && (
          <div className="folha px-margem py-14 lg:py-20">
            <h1 className="titulo-secao flex items-start gap-4">
              <Xis className="h-10 w-10 lg:h-12 lg:w-12" />
              Esta análise não abriu
            </h1>
            <p className="mt-4 max-w-[55ch]">
              Ela pode ter sido excluída, ou o servidor não respondeu. Confira se
              ela ainda está na sua lista.
            </p>
            <Button asChild className="mt-8">
              <Link href="/dashboard">Ver minhas análises</Link>
            </Button>
          </div>
        )}

        {analysis && (
          <div className="folha">
            <AnalysisHeader analysis={analysis} isCompleted={isCompleted} />
            {isCompleted && resume && <ResumeNotice resume={resume} />}
            {isProcessing && <ProcessingState analysis={analysis} />}
            {isFailed && <FailedState analysis={analysis} />}
            {isCompleted && (
              <>
                <LevelDiscrepancyAlert analysis={analysis} />
                <DetailedScores analysis={analysis} />
                <ATSScore analysis={analysis} />
              </>
            )}
          </div>
        )}

        {analysis && isCompleted && (
          <>
            <ToggleDetailsButton
              showDetails={showDetails}
              onToggle={() => setShowDetails(!showDetails)}
            />
            <div id="analise-completa">
              {showDetails && <DetailedAnalysis analysis={analysis} />}
            </div>
            <div className="mt-8">
              <NewResume analysis={analysis} actions={resumeActions} />
            </div>
          </>
        )}
      </main>
    </>
  );
}
