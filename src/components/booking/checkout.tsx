"use client";

import type { InputHTMLAttributes, ReactNode } from "react";
import { HouseIcon } from "@/components/ui/house-icons/HouseIcon";

/** One part of the checkout. A heading, a line if it helps, and the choice itself. */
export function Part({ id, title, note, children }: { id: string; title: string; note?: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="grid scroll-mt-24 gap-5">
      <div className="grid gap-1">
        <h2 id={id} className="h-block !mb-0">{title}</h2>
        {note ? <p className="text-base leading-snug text-ink-muted">{note}</p> : null}
      </div>
      {children}
    </section>
  );
}

/** A radio as a full-width row: the whole row is the target, and the chosen one takes the colour. */
export function ChoiceRow({
  name,
  value,
  checked,
  disabled,
  onSelect,
  title,
  detail,
  right,
}: {
  name: string;
  value: string;
  checked: boolean;
  disabled?: boolean;
  onSelect: () => void;
  title: string;
  detail?: ReactNode;
  right?: ReactNode;
}) {
  return (
    <label
      className={`relative grid min-h-[4.5rem] grid-cols-[22px_minmax(0,1fr)_auto] items-center gap-x-3.5 rounded-[20px] px-4 py-3.5 transition-colors duration-quick has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ink ${
        checked ? "bg-sky-soft" : disabled ? "" : "hover:bg-paper-100/60"
      } ${disabled ? "cursor-not-allowed" : "cursor-pointer"}`}
    >
      <input type="radio" name={name} value={value} checked={checked} disabled={disabled} onChange={onSelect} className="sr-only" />
      <span
        aria-hidden
        className={`h-[22px] w-[22px] rounded-full bg-paper-0 transition-[border-width,border-color] duration-quick ${
          checked ? "border-[7px] border-crimson" : `border-2 ${disabled ? "border-paper-line" : "border-ink/40"}`
        }`}
      />
      <span className="min-w-0">
        <span className={`block text-base font-semibold leading-snug ${disabled ? "text-ink-muted" : "text-ink"}`}>{title}</span>
        {detail ? <span className={`block text-[0.9375rem] leading-snug ${checked ? "text-ink-soft" : "text-ink-muted"}`}>{detail}</span> : null}
      </span>
      {right ? <span className="text-right text-base font-semibold leading-snug text-ink">{right}</span> : null}
    </label>
  );
}

/** How many are going. The number stays put; the buttons stop at one and at the seats left. */
export function Stepper({ value, max, onChange }: { value: number; max: number; onChange: (n: number) => void }) {
  const btn =
    "grid h-12 w-12 cursor-pointer place-items-center rounded-full bg-paper-100 text-ink transition-colors hover:bg-paper-line disabled:cursor-not-allowed disabled:bg-paper-50 disabled:text-ink/30";
  return (
    <div role="group" aria-label="Number of travellers" className="flex items-center gap-1">
      <button type="button" className={btn} aria-label="One fewer" disabled={value <= 1} onClick={() => onChange(value - 1)}>
        <HouseIcon name="minus" size={20} />
      </button>
      <output aria-live="polite" className="tnum w-11 text-center text-2xl font-bold text-ink">{value}</output>
      <button type="button" className={btn} aria-label="One more" disabled={value >= max} onClick={() => onChange(value + 1)}>
        <HouseIcon name="plus" size={20} />
      </button>
    </div>
  );
}

/** A labelled input that says what is wrong right under itself. */
export function TextField({
  id,
  label,
  optional,
  error,
  onValue,
  className = "",
  ...input
}: Omit<InputHTMLAttributes<HTMLInputElement>, "onChange" | "className"> & {
  id: string;
  label: string;
  optional?: boolean;
  error?: string | null;
  onValue: (v: string) => void;
  className?: string;
}) {
  return (
    <div className={`field content-start ${className}`}>
      <label htmlFor={id}>
        {label}
        {optional ? <span className="font-normal text-ink-muted"> (optional)</span> : null}
      </label>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        onChange={(e) => onValue(e.target.value)}
        className={error ? "!border-crimson" : ""}
        {...input}
      />
      {error ? <FieldError id={`${id}-error`}>{error}</FieldError> : null}
    </div>
  );
}

export function FieldError({ id, children }: { id: string; children: ReactNode }) {
  return (
    <p id={id} role="alert" className="flex items-start gap-1.5 text-[0.9375rem] leading-snug text-crimson-deep">
      <HouseIcon name="alert" size={18} className="mt-px flex-none" />
      {children}
    </p>
  );
}

const GENDERS = [
  ["female", "Female"],
  ["male", "Male"],
  ["other", "Other"],
] as const;

/** Nothing is picked for anyone. Tapping the chosen one again clears it. */
export function GenderPick({ name, value, onChange }: { name: string; value: string; onChange: (v: string) => void }) {
  return (
    <fieldset className="field content-start">
      <legend className="mb-1.5 text-sm font-semibold">
        Gender<span className="font-normal text-ink-muted"> (optional)</span>
      </legend>
      <div className="flex h-12 rounded-full bg-paper-100 p-1">
        {GENDERS.map(([v, label]) => (
          <button
            key={v}
            type="button"
            aria-pressed={value === v}
            aria-label={`${label}, ${name}`}
            onClick={() => onChange(value === v ? "" : v)}
            className={`flex-1 cursor-pointer rounded-full text-[0.9375rem] font-semibold transition-colors duration-quick ${value === v ? "bg-ink text-ivory" : "text-ink-soft hover:text-ink"}`}
          >
            {label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

/** People already saved on the account, one tap to fill a form. */
export function SavedPeople({ people, onPick }: { people: { id: string; fullName: string }[]; onPick: (id: string) => void }) {
  if (people.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-[0.9375rem] text-ink-muted">Fill in</span>
      {people.map((p) => (
        <button
          key={p.id}
          type="button"
          onClick={() => onPick(p.id)}
          className="inline-flex min-h-11 cursor-pointer items-center rounded-full bg-paper-100 px-4 text-[0.9375rem] font-semibold text-ink transition-colors hover:bg-paper-line"
        >
          {p.fullName.split(" ")[0]}
        </button>
      ))}
    </div>
  );
}
