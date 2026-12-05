"use client";

import { CAMPAIGN_CONFIG } from "@/lib/campaign";
import { Icon } from "@/components/ui/Icon";

interface QrInvitationProps {
  /** Optional variant: 'hero' (compact for split hero) or 'standalone' (full luxury card) */
  variant?: "hero" | "standalone";
  className?: string;
}

/**
 * Dedicated Luxury QR-Code Invitation Frame
 *
 * Implements the prompt's rigorous specifications:
 * - True 1:1 square aspect ratio slot with protected quiet zone.
 * - Clean, high-contrast interior surface for flawless camera scanning.
 * - Double-line champagne hairline frame with luxury corner registration marks.
 * - Eyebrow label: "YOUR EARLY ACCESS"
 * - Concise instruction: "SCAN TO JOIN"
 * - Supporting label: "Join the priority list"
 * - Clearly marked architectural development placeholder when asset is awaiting drop-in.
 * - Accessible mobile direct action fallback for users viewing on the scanning device.
 */
export function QrInvitation({ variant = "standalone", className = "" }: QrInvitationProps) {
  const { qrImageSrc, googleFormUrl } = CAMPAIGN_CONFIG;
  const hasLiveQr = Boolean(qrImageSrc && qrImageSrc.trim().length > 0);
  const hasLiveForm = Boolean(googleFormUrl && googleFormUrl.trim().length > 0);

  return (
    <div
      id="priority-invitation"
      className={`relative mx-auto w-full max-w-[380px] transition-all duration-300 ${className}`}
    >
      {/* Outer ambient glow */}
      <div
        aria-hidden
        className="pointer-events-none absolute -inset-3 rounded-2xl bg-[radial-gradient(circle_at_50%_40%,rgb(199_168_107/0.14),transparent_70%)] blur-xl"
      />

      {/* Main Luxury Invitation Card Frame */}
      <div className="relative isolate overflow-hidden rounded-3xl border border-champagne/40 bg-night-800/95 p-6 shadow-[0_24px_64px_rgba(0,0,0,0.65)] sm:p-7">
        {/* Double-line inner hairline frame */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-2.5 rounded-2xl border border-champagne/20"
        />

        {/* Luxury corner registration marks (┌ ┐ └ ┘) */}
        <div aria-hidden className="pointer-events-none absolute left-3.5 top-3.5 h-3 w-3 border-l-2 border-t-2 border-champagne/70" />
        <div aria-hidden className="pointer-events-none absolute right-3.5 top-3.5 h-3 w-3 border-r-2 border-t-2 border-champagne/70" />
        <div aria-hidden className="pointer-events-none absolute bottom-3.5 left-3.5 h-3 w-3 border-b-2 border-l-2 border-champagne/70" />
        <div aria-hidden className="pointer-events-none absolute bottom-3.5 right-3.5 h-3 w-3 border-b-2 border-r-2 border-champagne/70" />

        {/* Header Header: Eyebrow + Status */}
        <div className="relative z-10 mb-5 flex items-center justify-between border-b border-night-line pb-3.5">
          <div className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-champagne animate-pulse" />
            <span className="t-meta !text-[0.6875rem] !tracking-[0.2em] text-champagne">
              YOUR EARLY ACCESS
            </span>
          </div>
          <span className="t-meta !text-[0.625rem] text-ivory-muted/70">
            INVITATION · 2026
          </span>
        </div>

        {/* Title & Scan Instruction */}
        <div className="relative z-10 mb-4 text-center">
          <h3 className="font-[family-name:var(--font-display)] text-[1.45rem] font-light tracking-wide text-ivory">
            SCAN TO JOIN
          </h3>
          <p className="t-meta mt-1 !text-[0.7rem] !tracking-[0.14em] text-champagne">
            Join the priority list
          </p>
        </div>

        {/* QR Code Container with High-Contrast Interior Surface & Quiet Zone */}
        <div className="relative z-10 mx-auto w-full max-w-[260px] sm:max-w-[280px]">
          <div className="relative aspect-square w-full overflow-hidden rounded-2xl bg-[#FFFDF8] p-4.5 shadow-[inset_0_2px_8px_rgba(0,0,0,0.1),0_8px_24px_rgba(0,0,0,0.4)]">
            {/* Fine border inside quiet zone */}
            <div
              aria-hidden
              className="pointer-events-none absolute inset-2 border border-black/10"
            />

            {hasLiveQr ? (
              /* Production QR Image: Unaltered, 1:1, full contrast */
              <div className="relative h-full w-full">
                <img
                  src={qrImageSrc}
                  alt="Scan QR code to join ONE-X-DESTINY priority list"
                  className="h-full w-full object-contain"
                />
              </div>
            ) : (
              /* Intentional Architectural Development Placeholder */
              <div className="flex h-full w-full flex-col items-center justify-between border border-dashed border-ink/25 bg-paper-50 p-3 text-center">
                <div className="flex w-full items-center justify-between text-ink-muted">
                  <span className="t-meta !text-[0.5625rem] !tracking-wider text-brass">
                    [ 1:1 SLOT ]
                  </span>
                  <span className="t-meta !text-[0.5625rem] text-ink-muted">
                    QUIET ZONE READY
                  </span>
                </div>

                <div className="my-auto grid place-items-center gap-1.5 py-2">
                  <div className="relative flex h-14 w-14 items-center justify-center rounded-2xl border border-brass/40 bg-paper-100 text-brass">
                    <svg
                      viewBox="0 0 24 24"
                      className="h-7 w-7"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.4"
                    >
                      <rect x="3" y="3" width="7" height="7" stroke="currentColor" />
                      <rect x="5" y="5" width="3" height="3" fill="currentColor" />
                      <rect x="14" y="3" width="7" height="7" stroke="currentColor" />
                      <rect x="16" y="5" width="3" height="3" fill="currentColor" />
                      <rect x="3" y="14" width="7" height="7" stroke="currentColor" />
                      <rect x="5" y="16" width="3" height="3" fill="currentColor" />
                      <path d="M14 14h3v3h-3zM18 18h3v3h-3zM14 20h2v1h-2z" fill="currentColor" />
                    </svg>
                  </div>
                  <span className="font-[family-name:var(--font-mono)] text-[0.6875rem] font-semibold uppercase tracking-wider text-ink">
                    QR Code Asset Slot
                  </span>
                  <span className="max-w-[170px] text-[0.625rem] leading-tight text-ink-muted">
                    Awaiting square QR code image. Set path in <code className="font-mono text-brass">src/lib/campaign.ts</code>
                  </span>
                </div>

                <div className="w-full border-t border-ink/10 pt-1.5">
                  <span className="t-meta !text-[0.5625rem] !tracking-normal text-brass">
                    Target: Google Form (Priority Waitlist)
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Technical Notice & Action Guidance */}
        <div className="relative z-10 mt-5 border-t border-night-line pt-3.5 text-center">
          <p className="text-[0.8125rem] leading-relaxed text-ivory-muted">
            Point your camera to join the inaugural access list. Early-bird departures are reserved in order of registration.
          </p>

          {/* On-device mobile direct action / placeholder notice */}
          <div className="mt-3.5">
            {hasLiveForm ? (
              <a
                href={googleFormUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-primary-night w-full !min-h-10 !text-[0.75rem]"
              >
                Open Google Form Directly <Icon name="arrow" size={14} />
              </a>
            ) : (
              <div className="inline-flex items-center gap-1.5 rounded-full border border-champagne/25 bg-night-900/80 px-3.5 py-1.5 text-center">
                <span className="t-meta !text-[0.625rem] !tracking-[0.1em] text-champagne">
                  Direct Form Link: Scheduled with Launch Deployment
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
