"use client";
import { RouteErrorFallback } from "@/components/ui/RouteErrorFallback";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <RouteErrorFallback error={error} reset={reset} backHref="/destinations/" backLabel="Browse destinations" />;
}
