"use client";

import { useState, type ReactNode, type FormEvent } from "react";

export type FieldDef =
  | { kind: "text" | "tel" | "email" | "url"; name: string; label: string; autoComplete?: string; placeholder?: string; half?: boolean }
  | { kind: "select"; name: string; label: string; options: string[]; half?: boolean }
  | { kind: "textarea"; name: string; label: string; placeholder?: string }
  | { kind: "check"; name: string; label: ReactNode; optional?: boolean };

export function PlaceholderForm({
  id,
  fields,
  submitLabel,
  note = "We respect your privacy and never send spam.",
  tone = "paper",
}: {
  id: string;
  fields: FieldDef[];
  submitLabel: string;
  note?: string;
  tone?: "paper" | "night";
}) {
  const [submitted, setSubmitted] = useState(false);
  const noteId = `${id}-note`;

  if (submitted) {
    return (
      <div
        className={`p-6 border ${
          tone === "paper" ? "border-paper-line bg-paper-50 text-ink" : "border-night-line bg-night-800 text-ivory"
        } grid gap-3`}
      >
        <div className="flex items-center gap-2">
          <span className="font-semibold text-[1.125rem]">Thank you for reaching out.</span>
        </div>
        <p className={`text-[0.9375rem] ${tone === "paper" ? "text-ink-muted" : "text-ivory-muted"}`}>
          We have received your details and our team will be in touch shortly.
        </p>
      </div>
    );
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitted(true);
  }

  return (
    <form id={id} onSubmit={handleSubmit} className="grid gap-5" aria-describedby={noteId}>
      <div className="grid gap-5 sm:grid-cols-2">
        {fields.map((f) => {
          const fid = `${id}-${f.name}`;
          if (f.kind === "check") {
            return (
              <label key={f.name} htmlFor={fid} className="check sm:col-span-2">
                <input id={fid} name={f.name} type="checkbox" />
                <span>
                  {f.label}
                  {f.optional ? <span className={tone === "paper" ? "text-ink-muted" : "text-ivory-muted"}> (optional)</span> : null}
                </span>
              </label>
            );
          }
          const span = "half" in f && f.half ? "" : "sm:col-span-2";
          return (
            <div key={f.name} className={`field ${span}`}>
              <label htmlFor={fid}>{f.label}</label>
              {f.kind === "select" ? (
                <select id={fid} name={f.name} defaultValue="">
                  <option value="" disabled>
                    Choose
                  </option>
                  {f.options.map((o) => (
                    <option key={o}>{o}</option>
                  ))}
                </select>
              ) : f.kind === "textarea" ? (
                <textarea id={fid} name={f.name} rows={4} placeholder={f.placeholder} />
              ) : (
                <input id={fid} name={f.name} type={f.kind} autoComplete={f.autoComplete} placeholder={f.placeholder} inputMode={f.kind === "tel" ? "tel" : undefined} />
              )}
            </div>
          );
        })}
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5">
        <button type="submit" className={`btn ${tone === "paper" ? "btn-primary-paper" : "btn-primary-night"}`}>
          {submitLabel}
        </button>
        <p id={noteId} className={`text-[0.8125rem] ${tone === "paper" ? "text-ink-muted" : "text-ivory-muted"}`}>
          {note}
        </p>
      </div>
    </form>
  );
}
