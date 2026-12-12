import { cn } from "@/lib/admin/ui/cn";

/** Placeholder block while data loads. Purely visual; pair with an sr-only status message. */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn("oxd-skeleton rounded-md", className)} />;
}

export function SkeletonLines({ lines = 3, className }: { lines?: number; className?: string }) {
  return (
    <div className={cn("space-y-2", className)} aria-hidden="true">
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} className={cn("h-3.5", i === lines - 1 ? "w-2/3" : "w-full")} />
      ))}
    </div>
  );
}

/** Announces loading to screen readers while skeletons are shown. */
export function LoadingStatus({ label }: { label: string }) {
  return (
    <p role="status" className="sr-only">
      {label}
    </p>
  );
}
