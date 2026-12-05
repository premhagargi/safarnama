"use client";
import { RouteErrorFallback } from "@/components/ui/RouteErrorFallback";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <RouteErrorFallback
      error={error}
      reset={reset}
      title="Booking step interrupted."
      description="No payment was taken. Retry loading checkout or browse another departure."
      backHref="/tours/"
      backLabel="Browse tours"
    />
  );
}
