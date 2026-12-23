import type { ReactNode } from "react";

/** Placeholder marker component (disabled in production launch). */
export function Placeholder({ show = false, label = "Placeholder" }: { show?: boolean; label?: string }) {
  if (!show) return null;
  return null;
}

/** A quiet label above something. */
export function Meridian({ children, className = "" }: { children?: ReactNode; className?: string }) {
  return children ? <p className={`text-base font-medium leading-snug opacity-75 ${className}`}>{children}</p> : null;
}

/** Section opener: a heading, and a line under it when it helps. */
export function SectionHead({
  title,
  intro,
  tone = "paper",
  align = "left",
  as: H = "h2",
  id,
}: {
  title: ReactNode;
  intro?: ReactNode;
  tone?: "paper" | "night";
  align?: "left" | "center";
  as?: "h1" | "h2";
  id?: string;
}) {
  return (
    <header className={`grid gap-3 ${align === "center" ? "mx-auto max-w-3xl text-center" : ""}`}>
      <H id={id} className="h-section">
        {title}
      </H>
      {intro ? (
        <p className={`t-body-l measure ${align === "center" ? "mx-auto" : ""} ${tone === "paper" ? "text-ink-muted" : "text-ivory-muted"}`}>
          {intro}
        </p>
      ) : null}
    </header>
  );
}

export function Fact({ label, value, tone = "paper" }: { label: string; value: ReactNode; tone?: "paper" | "night" }) {
  return (
    <div className="grid gap-1.5">
      <dt className={`t-meta ${tone === "paper" ? "text-ink-muted" : "text-ivory-muted"}`}>{label}</dt>
      <dd className="text-[0.9375rem] font-medium leading-snug">{value}</dd>
    </div>
  );
}

export function TypeLabel({ type }: { type: "tour" | "vacation" }) {
  return <span className="t-meta">{type === "tour" ? "Tour" : "Vacation"}</span>;
}
