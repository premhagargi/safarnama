import type { ReactNode } from "react";

/**
 * A designed form that does NOT submit (frontend-only build).
 *
 * The submit button is disabled — which also blocks implicit submission on
 * Enter — and a visible note says nothing is sent or saved.
 * BACKEND TODO: replace with a client form posting to the lead / Scout /
 * partner endpoints listed in plan §9 and docs/IMPLEMENTATION.md.
 */
export type FieldDef =
  | { kind: "text" | "tel" | "email" | "url"; name: string; label: string; autoComplete?: string; placeholder?: string; half?: boolean }
  | { kind: "select"; name: string; label: string; options: string[]; half?: boolean }
  | { kind: "textarea"; name: string; label: string; placeholder?: string }
  | { kind: "check"; name: string; label: ReactNode; optional?: boolean };

export function PlaceholderForm({
  id,
  fields,
  submitLabel,
  note = "Opens at launch. Nothing you type here is sent or saved.",
  tone = "paper",
}: {
  id: string;
  fields: FieldDef[];
  submitLabel: string;
  note?: string;
  tone?: "paper" | "night";
}) {
  const noteId = `${id}-note`;
  return (
    <form id={id} className="grid gap-5" aria-describedby={noteId} noValidate>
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
        <button type="submit" disabled className={`btn ${tone === "paper" ? "btn-primary-paper" : "btn-primary-night"}`}>
          {submitLabel}
        </button>
        <p id={noteId} className={`flex items-center gap-2 text-[0.8125rem] ${tone === "paper" ? "text-ink-muted" : "text-ivory-muted"}`}>
          <span className="ph-tag">Preview</span>
          {note}
        </p>
      </div>
    </form>
  );
}
