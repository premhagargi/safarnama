"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Spinner } from "@/components/ui/Spinner";

/**
 * A page's code failed to download: usually the site was updated while this
 * tab was open, so the old page asks for files that are gone. Only a full
 * reload fetches the new ones; retrying in place fails the same way.
 */
export function isStaleBuild(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  return (
    error.name === "ChunkLoadError" ||
    /loading (css )?chunk|failed to fetch dynamically imported module|importing a module script failed|error loading dynamically imported module/i.test(error.message)
  );
}

const digestOf = (error: unknown) =>
  error && typeof error === "object" && "digest" in error && typeof error.digest === "string" ? error.digest : null;

/**
 * Branded recovery card for the App Router `error.tsx` boundaries. "Try again"
 * re-fetches the page (Next's `retry`), or reloads the tab when the page's
 * code is out of date.
 */
export function RouteErrorFallback({
  error,
  retry,
  title = "This page didn’t load properly.",
  description = "Nothing you saved is lost. Try again, and if it still won’t open, the rest of the site is working.",
  backHref = "/",
  backLabel = "Go to the home page",
}: {
  error: unknown;
  retry: () => void;
  title?: string;
  description?: string;
  backHref?: string;
  backLabel?: string;
}) {
  const [trying, setTrying] = useState(false);
  const stale = isStaleBuild(error);
  const digest = digestOf(error);

  useEffect(() => {
    console.error("Route boundary caught error:", error);
  }, [error]);

  const again = () => {
    setTrying(true);
    if (stale) {
      window.location.reload();
      return;
    }
    retry();
    // A retry that fails again shows this card again; let the button be pressed once more.
    window.setTimeout(() => setTrying(false), 1500);
  };

  return (
    <section role="alert" className="surface-paper flex min-h-[68svh] items-center py-16">
      <div className="wrap">
        <div className="mx-auto max-w-xl">
          <div className="oxd-card">
            <div className="oxd-card__surface grid gap-5 border border-paper-line/50 p-7 sm:p-9">
              <h1 className="t-display-m text-ink">{stale ? "The site was just updated." : title}</h1>
              <p className="t-body-sm text-ink-soft leading-relaxed">
                {stale ? "Reload to get the newest version of this page. Nothing you saved is lost." : description}
              </p>
              <div className="flex flex-wrap gap-3 pt-2">
                <button type="button" onClick={again} disabled={trying} aria-busy={trying} className="btn btn-crimson min-w-36 cursor-pointer">
                  {trying ? <Spinner size={14} className="text-ivory" /> : null}
                  {stale ? "Reload page" : trying ? "Trying again" : "Try again"}
                </button>
                <Link href={backHref} className="btn btn-ghost-paper">
                  {backLabel}
                </Link>
              </div>
              {digest ? <p className="t-meta text-ink-muted">If you write to us, quote {digest}</p> : null}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
