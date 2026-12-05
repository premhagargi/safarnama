"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import {
  BookingPageSkeleton,
  DestinationDetailSkeleton,
  DestinationsListingSkeleton,
  StoriesListingSkeleton,
  StoryDetailSkeleton,
  TripDetailSkeleton,
  TripListingSkeleton,
} from "./PageSkeletons";

export type SkeletonVariant =
  | "trip-listing"
  | "trip-detail"
  | "destinations-listing"
  | "destination-detail"
  | "stories-listing"
  | "story-detail"
  | "booking";

function renderSkeleton(variant: SkeletonVariant) {
  switch (variant) {
    case "trip-listing":
      return <TripListingSkeleton />;
    case "trip-detail":
      return <TripDetailSkeleton />;
    case "destinations-listing":
      return <DestinationsListingSkeleton />;
    case "destination-detail":
      return <DestinationDetailSkeleton />;
    case "stories-listing":
      return <StoriesListingSkeleton />;
    case "story-detail":
      return <StoryDetailSkeleton />;
    case "booking":
      return <BookingPageSkeleton />;
  }
}

/**
 * Displays a layout-matched shimmer skeleton briefly on initial mount / route
 * entry even when catalog data is locally bundled, keeping SSR semantic HTML
 * intact underneath for SEO and immediate hydration.
 */
export function SkeletonGate({
  variant,
  durationMs = 450,
  className = "absolute inset-0 z-30 bg-paper-50 overflow-hidden",
}: {
  variant: SkeletonVariant;
  durationMs?: number;
  className?: string;
}) {
  const pathname = usePathname();
  const [phase, setPhase] = useState<"idle" | "showing" | "fading" | "done">("idle");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setPhase("done");
      return;
    }

    setPhase("showing");
    let unmountTimer: ReturnType<typeof setTimeout> | null = null;
    const fadeTimer = setTimeout(() => {
      setPhase("fading");
      unmountTimer = setTimeout(() => setPhase("done"), 200);
    }, durationMs);

    return () => {
      clearTimeout(fadeTimer);
      if (unmountTimer) clearTimeout(unmountTimer);
    };
  }, [pathname, durationMs]);

  if (phase === "idle" || phase === "done") return null;

  return (
    <div
      aria-hidden="true"
      className={`${className} transition-opacity duration-200 ${
        phase === "fading" ? "opacity-0 pointer-events-none" : "opacity-100 pointer-events-none"
      }`}
    >
      {renderSkeleton(variant)}
    </div>
  );
}
