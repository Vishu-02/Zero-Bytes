"use client";

import * as React from "react";

const STORAGE_KEY = "docuproof:demo-mode";

interface DemoModeContextValue {
  demoMode: boolean;
  isHydrated: boolean;
  setDemoMode: (enabled: boolean) => void;
  toggleDemoMode: () => void;
}

const DemoModeContext = React.createContext<DemoModeContextValue | null>(null);

export function DemoModeProvider({ children }: { children: React.ReactNode }) {
  const [demoMode, setDemoModeState] = React.useState(true);
  const [isHydrated, setIsHydrated] = React.useState(false);

  React.useEffect(() => {
    const id = window.setTimeout(() => {
      try {
        const stored = window.localStorage.getItem(STORAGE_KEY);
        if (stored === "false") {
          setDemoModeState(false);
        } else if (stored === "true") {
          setDemoModeState(true);
        }
      } catch {
        // Ignore storage errors in restricted contexts.
      }
      setIsHydrated(true);
    }, 0);

    return () => window.clearTimeout(id);
  }, []);

  const setDemoMode = React.useCallback((enabled: boolean) => {
    setDemoModeState(enabled);
    try {
      window.localStorage.setItem(STORAGE_KEY, String(enabled));
    } catch {
      // Ignore storage errors in restricted contexts.
    }
  }, []);

  const toggleDemoMode = React.useCallback(() => {
    setDemoMode(!demoMode);
  }, [demoMode, setDemoMode]);

  const value = React.useMemo(
    () => ({ demoMode, isHydrated, setDemoMode, toggleDemoMode }),
    [demoMode, isHydrated, setDemoMode, toggleDemoMode],
  );

  return (
    <DemoModeContext.Provider value={value}>
      {children}
    </DemoModeContext.Provider>
  );
}

export function useDemoMode(): DemoModeContextValue {
  const context = React.useContext(DemoModeContext);
  if (!context) {
    throw new Error("useDemoMode must be used within a DemoModeProvider.");
  }
  return context;
}
