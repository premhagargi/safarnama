"use client";

import { useEffect } from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Global error boundary:", error);
  }, [error]);

  return (
    <html lang="en">
      <body className="bg-[#f8f5ef] text-[#27262d] antialiased">
        <main className="mx-auto flex min-h-screen max-w-xl items-center justify-center px-5 py-16">
          <div className="w-full rounded-[28px] border border-[#e3dcd0] bg-white p-8 shadow-lg">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#c42746]">
              ONE-X-DESTINY · Recovery
            </p>
            <h1 className="mt-3 text-2xl font-light text-[#27262d]">
              Something went off-route.
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#6b665d]">
              Please try reloading the view. If the issue persists, return to the home page.
            </p>
            {error.digest ? (
              <p className="mt-3 text-xs font-mono text-[#8b857a]">Ref · {error.digest}</p>
            ) : null}
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => reset()}
                className="inline-flex h-11 items-center justify-center rounded-full bg-[#c42746] px-6 text-sm font-semibold text-white hover:bg-[#a61e39] cursor-pointer"
              >
                Reload page
              </button>
              <a
                href="/"
                className="inline-flex h-11 items-center justify-center rounded-full border border-[#dfd8cc] px-6 text-sm font-semibold text-[#27262d] hover:border-[#27262d]"
              >
                Back to Home
              </a>
            </div>
          </div>
        </main>
      </body>
    </html>
  );
}
