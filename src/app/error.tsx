"use client";

import { RouteErrorFallback } from "@/components/ui/RouteErrorFallback";

export default function AppError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  return <RouteErrorFallback error={error} retry={retry} />;
}
