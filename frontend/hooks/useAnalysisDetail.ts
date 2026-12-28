import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import api from "@/lib/api";
import Cookies from "js-cookie";
import { AnalysisData } from "@/types/analysis";
import { pollingInterval, usePolling } from "./usePolling";

export const useAnalysisDetail = (analysisId: string | string[]) => {
  const [analysis, setAnalysis] = useState<AnalysisData | null>(null);
  const [loading, setLoading] = useState(true);
  const [showDetails, setShowDetails] = useState(false);
  const router = useRouter();

  const fetchAnalysis = useCallback(async () => {
    try {
      setLoading(true);
      const response = await api.get(`/analyses/${analysisId}`);

      setAnalysis(response.data);
    } catch (error: any) {
      console.error("Erro ao buscar análise:", error);

      if (error.response?.status === 401) {
        Cookies.remove("accessToken");
        Cookies.remove("refreshToken");
        localStorage.removeItem("accessToken");
        localStorage.removeItem("refreshToken");
        router.push("/login");
      }
    } finally {
      setLoading(false);
    }
  }, [analysisId, router]);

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
