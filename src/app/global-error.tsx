"use client";

import { useEffect, useState } from "react";

/**
 * Shown when the site's frame itself (header, footer, providers) fails, so it
 * can't lean on the site's stylesheet or fonts: everything it needs is inline.
 * The main button reloads the tab for real, because the commonest cause is a
 * page left open across a site update, which only a reload fixes.
 */
const ink = "#27262d";
const crimson = "#c42746";

export default function GlobalError({ error }: { error: unknown; retry: () => void }) {
  const [reloading, setReloading] = useState(false);
  const digest = error && typeof error === "object" && "digest" in error && typeof error.digest === "string" ? error.digest : null;

  useEffect(() => {
    console.error("Global error boundary:", error);
  }, [error]);

  const button = {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    minHeight: 48,
    padding: "0 24px",
    borderRadius: 999,
    fontSize: 15,
    fontWeight: 600,
    fontFamily: "inherit",
    textDecoration: "none",
    cursor: "pointer",
  } as const;

  return (
    <html lang="en-IN">
      <head>
        <title>One X Destiny</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </head>
      <body style={{ margin: 0, background: "#f8f5ef", color: ink, fontFamily: "'DM Sans', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" }}>
        <main role="alert" style={{ minHeight: "100svh", display: "grid", placeItems: "center", padding: "64px 20px", boxSizing: "border-box" }}>
          <div style={{ width: "100%", maxWidth: 520, background: "#fff", border: "1px solid #e3dcd0", borderRadius: 28, padding: 32, boxSizing: "border-box" }}>
            <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: crimson }}>One X Destiny</p>
            <h1 style={{ margin: "12px 0 0", fontSize: 26, lineHeight: 1.2, fontWeight: 700, letterSpacing: "-0.02em" }}>This page didn&rsquo;t load properly.</h1>
            <p style={{ margin: "10px 0 0", fontSize: 16, lineHeight: 1.5, color: "#4a4752" }}>
              Reloading usually fixes it. Your bookings and anything you saved are safe.
            </p>
            <div style={{ marginTop: 24, display: "flex", flexWrap: "wrap", gap: 12 }}>
              <button
                type="button"
                disabled={reloading}
                onClick={() => {
                  setReloading(true);
                  window.location.reload();
                }}
                style={{ ...button, border: "none", background: crimson, color: "#fff", minWidth: 150, opacity: reloading ? 0.7 : 1 }}
              >
                {reloading ? "Reloading" : "Reload page"}
              </button>
              {/* A plain link: the app's router may be what failed. */}
              {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
              <a href="/" style={{ ...button, border: "1px solid #dfd8cc", color: ink }}>
                Go to the home page
              </a>
            </div>
            {digest ? <p style={{ margin: "20px 0 0", fontSize: 13, color: "#65626e" }}>If you write to us, quote {digest}</p> : null}
          </div>
        </main>
      </body>
    </html>
  );
}
