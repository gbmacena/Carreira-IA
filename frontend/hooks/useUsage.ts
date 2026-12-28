import { useCallback, useState } from "react";
import api from "@/lib/api";
import { Usage } from "@/types";

/** Sem resposta fica `null`: o número é só um aviso, e o envio não depende dele. */
export function useUsage() {
  const [usage, setUsage] = useState<Usage | null>(null);

  const loadUsage = useCallback(async () => {
    try {
      const { data } = await api.get("/usage");
      setUsage(data);
    } catch {
      setUsage(null);
    }
  }, []);

  return { usage, loadUsage };
}
