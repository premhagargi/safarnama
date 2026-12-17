"use client";

import { useEffect, useState } from "react";
import { readVisitChoice, saveVisitChoice, VISIT_CHOICE_EVENT, type VisitChoiceValue } from "@/lib/visit-consent";

/** Change your mind, from the privacy page. */
export function VisitChoice() {
  const [choice, setChoice] = useState<VisitChoiceValue | null>(null);
  useEffect(() => {
    const read = () => setChoice(readVisitChoice());
    read();
    window.addEventListener(VISIT_CHOICE_EVENT, read);
    return () => window.removeEventListener(VISIT_CHOICE_EVENT, read);
  }, []);
  const button = (value: VisitChoiceValue, label: string) => (
    <button
      type="button"
      aria-pressed={choice === value}
      onClick={() => {
        saveVisitChoice(value);
        // Saying no also forgets the visitor number already set.
        if (value === "no") void fetch("/api/visits/", { method: "DELETE" }).catch(() => undefined);
      }}
      className={`min-h-11 cursor-pointer rounded-full border px-5 text-sm font-semibold ${choice === value ? "border-ink bg-ink text-paper-0" : "border-paper-line text-ink"}`}
    >
      {label}
    </button>
  );
  return (
    <div className="flex flex-wrap items-center gap-3">
      {button("yes", "Allow")}
      {button("no", "Don't save")}
    </div>
  );
}
