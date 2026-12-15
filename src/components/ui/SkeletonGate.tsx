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

/**
 * Tracks whether initial SSR hydration has finished in this browser tab.
 * - Initial SSR load / hard refresh: returns null immediately so SSR content
 *   never flashes under a post-hydration skeleton ("render once -> re-render").
 * - In-app client navigations: initializes `"showing"` on Render #1 so users
 *   see a clean Skeleton -> Content reveal with zero content-flash-first bug.
 */
let clientHasBooted = false;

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

function SkeletonGateInner({
  variant,
  durationMs = 380,
  className = "absolute inset-0 z-30 bg-paper-50 overflow-hidden",
}: {
  variant: SkeletonVariant;
  durationMs?: number;
  className?: string;
}) {
  const [phase, setPhase] = useState<"showing" | "fading" | "done">(() => {
    if (typeof window === "undefined" || !clientHasBooted) return "done";
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return "done";
    return "showing";
  });

  useEffect(() => {
    clientHasBooted = true;
    if (phase === "done") return;

    let unmountTimer: ReturnType<typeof setTimeout> | null = null;
    const fadeTimer = setTimeout(() => {
      setPhase("fading");
      unmountTimer = setTimeout(() => setPhase("done"), 180);
    }, durationMs);

    return () => {
      clearTimeout(fadeTimer);
      if (unmountTimer) clearTimeout(unmountTimer);
    };
    // Only run once when this SkeletonGateInner instance mounts for the current route
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [durationMs]);

  if (phase === "done") return null;

  return (
    <div
      aria-hidden="true"
      className={`${className} transition-opacity duration-quick pointer-events-none ${
        phase === "fading" ? "opacity-0" : "opacity-100"
      }`}
    >
      {renderSkeleton(variant)}
    </div>
  );
}

export function SkeletonGate({
  variant,
  durationMs = 380,
  className = "absolute inset-0 z-30 bg-paper-50 overflow-hidden",
}: {
  variant: SkeletonVariant;
  durationMs?: number;
  className?: string;
}) {
  const pathname = usePathname();
  return <SkeletonGateInner key={pathname} variant={variant} durationMs={durationMs} className={className} />;
}
