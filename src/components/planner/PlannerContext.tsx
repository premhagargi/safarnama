"use client";

import { createContext, useCallback, useContext, useState, type ReactNode } from "react";

interface PlannerContextValue {
  isOpen: boolean;
  /** prefill: pre-typed message text; destHint: destination slug to auto-fill Where chip */
  open: (prefill?: string, destHint?: string) => void;
  close: () => void;
  prefill: string;
  /** destination slug passed from the current page (e.g. "spiti") */
  destHint: string;
}

const PlannerContext = createContext<PlannerContextValue>({
  isOpen: false,
  open: () => {},
  close: () => {},
  prefill: "",
  destHint: "",
});

export function PlannerProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [prefill, setPrefill] = useState("");
  const [destHint, setDestHint] = useState("");

  const open = useCallback((text?: string, dest?: string) => {
    setPrefill(text ?? "");
    setDestHint(dest ?? "");
    setIsOpen(true);
  }, []);

  const close = useCallback(() => {
    setIsOpen(false);
  }, []);

  return (
    <PlannerContext.Provider value={{ isOpen, open, close, prefill, destHint }}>
      {children}
    </PlannerContext.Provider>
  );
}

export function usePlanner() {
  return useContext(PlannerContext);
}
