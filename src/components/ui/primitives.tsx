import type { ReactNode } from "react";

/** Mark on every provisional fact. Removing `provisional` from data removes the mark. */
export function Placeholder({ show = true, label = "Placeholder" }: { show?: boolean; label?: string }) {
  if (!show) return null;
  return (
    <span className="ph-tag" title="Provisional — replaced when the stakeholder's package list arrives">
      {label}
    </span>
  );
}

/** Meridian rule with optional mono metadata in the middle or at the start. */
export function Meridian({
  children,
  lead,
  end,
  className = "",
}: {
  children?: ReactNode;
  lead?: boolean;
  end?: boolean;
  className?: string;
}) {
  return (
    <div className={`meridian ${lead ? "meridian--lead" : ""} ${end ? "meridian--end" : ""} ${className}`}>
      {children ? <span className="t-meta whitespace-nowrap">{children}</span> : null}
    </div>
  );
}

/** Section opener: label on the Meridian, then a display heading. */
export function SectionHead({
  label,
  title,
  intro,
  tone = "paper",
  align = "left",
  as: H = "h2",
  id,
}: {
  label: string;
  title: ReactNode;
  intro?: ReactNode;
  tone?: "paper" | "night";
  align?: "left" | "center";
  as?: "h1" | "h2";
  id?: string;
}) {
  return (
    <header className={`rise grid gap-5 ${align === "center" ? "mx-auto max-w-3xl text-center" : ""}`}>
      <Meridian lead={align === "left"} end={align === "left"} className={tone === "paper" ? "meridian--brass" : ""}>
        {label}
      </Meridian>
      <H id={id} className="t-display-m">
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
  return <span className="t-meta">{type === "tour" ? "TOUR" : "VACATION"}</span>;
}
