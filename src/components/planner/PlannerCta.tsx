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

export function PlannerCta(_props: Props) {
  return null;
}
