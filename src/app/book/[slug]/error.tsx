"use client";
import { RouteErrorFallback } from "@/components/ui/RouteErrorFallback";

export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <RouteErrorFallback
      error={error}
      retry={retry}
      title="Checkout didn’t load properly."
      description="No payment was taken. Try again, or pick another departure."
      backHref="/tours/"
      backLabel="Browse tours"
    />
  );
}
