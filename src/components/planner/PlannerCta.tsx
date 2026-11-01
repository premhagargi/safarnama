"use client";

/**
 * PlannerCta — a small client button that opens the planner drawer,
 * pre-seeding the Where chip with the current destination/trip context.
 *
 * Use in server components (destination page, trip detail) like:
 *   <PlannerCta destSlug="spiti" label="Plan a trip to Spiti ✦" />
 */

import { usePlanner } from "./PlannerContext";

interface Props {
  /** Destination slug — resolves to city name inside PlannerPane */
  destSlug?: string;
  /** Button label; defaults to "Plan a trip ✦" */
  label?: string;
  /** Visual variant */
  variant?: "pill" | "btn-ghost" | "btn-ghost-night";
  className?: string;
}

export function PlannerCta({
  destSlug,
  label,
  variant = "pill",
  className = "",
}: Props) {
  const { open } = usePlanner();

  const text = label ?? (destSlug ? `Plan a trip ✦` : "Plan a trip ✦");

  const baseClass =
    variant === "pill"
      ? "planner-pill"
      : variant === "btn-ghost-night"
      ? "btn btn-ghost-night"
      : "btn btn-ghost";

  return (
    <button
      type="button"
      onClick={() => open("", destSlug)}
      className={`${baseClass} ${className}`.trim()}
    >
      {text}
    </button>
  );
}
