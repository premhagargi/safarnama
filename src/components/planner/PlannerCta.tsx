"use client";

/**
 * PlannerCta — a small client button that opens the planner drawer,
 * pre-seeding the Where chip with the current destination/trip context.
 *
 * Use in server components (destination page, trip detail) like:
 *   <PlannerCta destSlug="spiti" label="Plan a trip to Spiti ✦" />
 */

import { usePlanner } from "./PlannerContext";
import { BrandIcon } from "@/components/brand/Logo";

interface Props {
  /** Destination slug — resolves to city name inside PlannerPane */
  destSlug?: string;
  /** Button label; defaults to "Plan a trip" */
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

  const isNight = variant === "btn-ghost-night";
  const defaultLabel = destSlug ? "Plan a trip" : "Plan a trip";

  const baseClass =
    variant === "pill"
      ? "planner-pill inline-flex items-center gap-1.5"
      : variant === "btn-ghost-night"
      ? "btn btn-ghost-night inline-flex items-center gap-1.5"
      : "btn btn-ghost inline-flex items-center gap-1.5";

  return (
    <button
      type="button"
      onClick={() => open("", destSlug)}
      className={`${baseClass} ${className}`.trim()}
    >
      <BrandIcon tone={isNight ? "night" : "paper"} size={13} className="shrink-0" />
      <span>{label ?? defaultLabel}</span>
    </button>
  );
}
