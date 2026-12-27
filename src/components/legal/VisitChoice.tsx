"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { readVisitChoice, saveVisitChoice, VISIT_CHOICE_EVENT, type VisitChoiceValue } from "@/lib/visit-consent";

async function forget() {
  try {
    const res = await fetch("/api/visits/", { method: "DELETE", credentials: "same-origin" });
    if (!res.ok) throw new Error(String(res.status));
    toast.success("Choice saved", { description: "We won't remember how you found us, and the cookie is gone." });
  } catch {
    toast.error("Your choice is saved, but the cookie wasn't removed", {
      description: "We won't use it. Check your connection, then try again to clear it.",
      action: { label: "Try again", onClick: () => void forget() },
    });
  }
}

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
        if (choice === value) return;
        saveVisitChoice(value);
        if (value === "yes") return void toast.success("Choice saved", { description: "We'll remember which link brought you here." });
        // Saying no also forgets the visitor number already set, which only the server can clear.
        void forget();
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
