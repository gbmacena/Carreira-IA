"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import LoadingSpinner from "@/components/LoadingSpinner";
import DashboardHeader from "@/components/Dashboard/DashboardHeader";
import UploadForm from "@/components/Dashboard/UploadForm";
import AnalysisHistory from "@/components/Dashboard/AnalysisHistory";
import { useAnalysis } from "@/hooks/useAnalysis";
import { useUsage } from "@/hooks/useUsage";

export default function DashboardPage() {
  const { user, logout, loading: authLoading } = useAuth();
  const router = useRouter();
  const { analyses, loaded, error, loadHistory, deleteAnalysis } =
    useAnalysis();
  const { usage, loadUsage } = useUsage();
  const failures = analyses.filter(({ status }) => status === "FAILED").length;

  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/login");
      return;
    }

    if (user) {
      loadHistory();
    }
  }, [user, authLoading, router, loadHistory]);

  // Análise que falha devolve o envio, então a conta muda junto com a lista.
  useEffect(() => {
    if (user) loadUsage();
  }, [user, failures, loadUsage]);

  if (authLoading) {
    return <LoadingSpinner />;
  }

  if (!user) {
    return <LoadingSpinner />;
  }

  return (
    <>
      <DashboardHeader user={user} onLogout={logout} />
      <main className="mx-auto grid max-w-[84rem] items-start gap-6 px-3 pb-14 sm:px-8 lg:grid-cols-[26rem_minmax(0,1fr)]">
        <h1 className="sr-only">Painel de currículos</h1>
        <UploadForm
          onUploadSuccess={loadHistory}
          onSubmitted={loadUsage}
          usage={usage}
        />
        <AnalysisHistory
          analyses={analyses}
          loaded={loaded}
          error={error}
          onRetry={loadHistory}
          onDelete={deleteAnalysis}
        />
      </main>
    </>
  );
}
