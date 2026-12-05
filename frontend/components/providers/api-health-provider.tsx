"use client";

import * as React from "react";

import { DocuProofApiError, getHealth } from "@/lib/api";
import type { HealthResponse } from "@/lib/contracts";

export type ApiHealthStatus = "loading" | "online" | "offline";

interface ApiHealthContextValue {
  status: ApiHealthStatus;
  data: HealthResponse | null;
  error: string | null;
  isRefreshing: boolean;
  lastCheckedAt: Date | null;
  refresh: () => Promise<void>;
}

const ApiHealthContext = React.createContext<ApiHealthContextValue | null>(
  null,
);

export function ApiHealthProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [status, setStatus] = React.useState<ApiHealthStatus>("loading");
  const [data, setData] = React.useState<HealthResponse | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = React.useState(false);
  const [lastCheckedAt, setLastCheckedAt] = React.useState<Date | null>(null);
  const mountedRef = React.useRef(true);

  React.useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const refresh = React.useCallback(async () => {
    setIsRefreshing(true);
    try {
      const health = await getHealth();
      if (!mountedRef.current) return;
      setData(health);
      setStatus("online");
      setError(null);
    } catch (caught) {
      if (!mountedRef.current) return;
      setData(null);
      setStatus("offline");
      setError(
        caught instanceof DocuProofApiError
          ? caught.message
          : "Could not reach the DocuProof API.",
      );
    } finally {
      if (!mountedRef.current) return;
      setIsRefreshing(false);
      setLastCheckedAt(new Date());
    }
  }, []);

  React.useEffect(() => {
    // Defer the first fetch out of the effect body so React's state updates
    // happen from an async callback rather than a synchronous render cascade.
    const initial = window.setTimeout(() => {
      void refresh();
    }, 0);

    const interval = window.setInterval(() => {
      void refresh();
    }, 60_000);

    return () => {
      window.clearTimeout(initial);
      window.clearInterval(interval);
    };
  }, [refresh]);

  const value = React.useMemo(
    () => ({ status, data, error, isRefreshing, lastCheckedAt, refresh }),
    [status, data, error, isRefreshing, lastCheckedAt, refresh],
  );

  return (
    <ApiHealthContext.Provider value={value}>
      {children}
    </ApiHealthContext.Provider>
  );
}

export function useApiHealth(): ApiHealthContextValue {
  const context = React.useContext(ApiHealthContext);
  if (!context) {
    throw new Error("useApiHealth must be used within an ApiHealthProvider.");
  }
  return context;
}
