"use client";

import Link from "next/link";
import { useEffect } from "react";

/**
 * Branded error recovery card used by Next.js App Router `error.tsx` boundaries.
 */
export function RouteErrorFallback({
  error,
  reset,
  title = "We ran into an unexpected interruption.",
  description = "Nothing is lost. You can retry loading this page right now or return to another section.",
  backHref = "/",
  backLabel = "Return home",
}: {
  error: Error & { digest?: string };
  reset: () => void;
  title?: string;
  description?: string;
  backHref?: string;
  backLabel?: string;
}) {
  useEffect(() => {
    console.error("Route boundary caught error:", error);
  }, [error]);

  return (
    <section className="surface-paper flex min-h-[68svh] items-center py-16">
      <div className="wrap">
        <div className="mx-auto max-w-xl">
          <div className="oxd-card">
            <div className="oxd-card__surface grid gap-5 border border-paper-line/50 p-7 sm:p-9">
              <p className="t-meta text-crimson">Temporary interruption</p>
              <h1 className="t-display-m text-ink">{title}</h1>
              <p className="t-body-sm text-ink-soft leading-relaxed">{description}</p>
              {error.digest ? (
                <p className="t-meta text-ink-muted">Reference · {error.digest}</p>
              ) : null}
              <div className="flex flex-wrap gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => reset()}
                  className="btn btn-crimson cursor-pointer"
                >
                  Try again
                </button>
                <Link href={backHref} className="btn btn-ghost-paper">
                  {backLabel}
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
