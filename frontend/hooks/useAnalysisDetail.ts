import { useState, useEffect, useCallback } from "react";
import api from "@/lib/api";
import { AnalysisData } from "@/types/analysis";
import { pollingInterval, usePolling } from "./usePolling";

export const useAnalysisDetail = (analysisId: string | string[]) => {
  const [analysis, setAnalysis] = useState<AnalysisData | null>(null);
  const [loading, setLoading] = useState(true);
  const [showDetails, setShowDetails] = useState(false);

  const fetchAnalysis = useCallback(async () => {
    try {
      setLoading(true);
      const response = await api.get(`/analyses/${analysisId}`);

      setAnalysis(response.data);
    } catch (error) {
      console.error("Erro ao buscar análise:", error);
    } finally {
      setLoading(false);
    }
  }, [analysisId]);

  useEffect(() => {
    fetchAnalysis();
  }, [fetchAnalysis]);

  usePolling(fetchAnalysis, analysis && pollingInterval([analysis]));

  const isProcessing =
    analysis?.status === "PENDING" || analysis?.status === "PROCESSING";
  const isCompleted = analysis?.status === "COMPLETED";
  const isFailed = analysis?.status === "FAILED";

  return {
    analysis,
    loading,
    showDetails,
    setShowDetails,
    isProcessing,
    isCompleted,
    isFailed,
    fetchAnalysis,
  };
};
