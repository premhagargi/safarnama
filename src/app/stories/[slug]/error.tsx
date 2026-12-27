"use client";
import { RouteErrorFallback } from "@/components/ui/RouteErrorFallback";

export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  return <RouteErrorFallback error={error} retry={retry} backHref="/stories/" backLabel="All stories" />;
}
