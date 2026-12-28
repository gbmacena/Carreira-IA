import { useState, useCallback } from "react";
import { Analysis } from "@/types";
import { useAuth } from "@/context/AuthContext";
import api from "@/lib/api";
import { pollingInterval, usePolling } from "./usePolling";

export function useAnalysis() {
  const [analyses, setAnalyses] = useState<Analysis[]>([]);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(false);
  const { logout } = useAuth();

  const loadHistory = useCallback(async () => {
    try {
      setLoading(true);
      const response = await api.get("/analyses");
      setAnalyses(response.data);
      setLoaded(true);
      setError(false);
    } catch (err: any) {
      if (err.response?.status === 401) {
        logout();
      }
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [logout]);

  const deleteAnalysis = async (analysisId: string) => {
    try {
      await api.delete(`/analyses/${analysisId}`);
      await loadHistory();
    } catch (err: any) {
      console.error("Erro ao deletar análise:", err);
      throw err;
    }
  };

  usePolling(
    loadHistory,
    pollingInterval([
      ...analyses,
      ...analyses.flatMap(({ resumeStatus, waitingUntil }) =>
        resumeStatus ? [{ status: resumeStatus, waitingUntil }] : [],
      ),
    ]),
  );

  return {
    analyses,
    loading,
    loaded,
    error,
    loadHistory,
    deleteAnalysis,
  };
}
