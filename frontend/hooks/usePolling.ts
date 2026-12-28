import { useEffect } from "react";
import { ANALYSIS_STATUS, API_CONFIG } from "@/constants";
import { Analysis } from "@/types";

/** De quanto em quanto tempo consultar, ou `null` quando já terminou tudo. */
export const pollingInterval = (analyses: Analysis[]): number | null => {
  const open = analyses.filter(
    ({ status }) =>
      status === ANALYSIS_STATUS.PENDING ||
      status === ANALYSIS_STATUS.PROCESSING,
  );
  if (!open.length) return null;

  return open.every(({ waitingUntil }) => waitingUntil)
    ? API_CONFIG.QUOTA_POLLING_INTERVAL
    : API_CONFIG.POLLING_INTERVAL;
};

export function usePolling(load: () => void, interval: number | null) {
  useEffect(() => {
    if (!interval) return;
    const timer = setInterval(load, interval);
    return () => clearInterval(timer);
  }, [load, interval]);
}
