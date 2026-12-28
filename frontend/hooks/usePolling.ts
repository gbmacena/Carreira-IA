import { useEffect } from "react";
import { API_CONFIG } from "@/constants";

const RUNNING = ["PENDING", "PROCESSING", "QUEUED"];

interface Job {
  status: string;
  waitingUntil?: string | null;
}

/** De quanto em quanto tempo consultar, ou `null` quando já terminou tudo. */
export const pollingInterval = (jobs: Job[]): number | null => {
  const open = jobs.filter(({ status }) => RUNNING.includes(status));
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
