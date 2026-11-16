"use client";

import React, { useState, useRef, useEffect } from "react";
import { toPng } from "html-to-image";
import { RevealDestination } from "@/data/revealDestinations";
import { toast } from "sonner";

interface DestinationRevealPassProps {
  destination: RevealDestination;
  userName: string;
  onExploreMore?: () => void;
}

export default function DestinationRevealPass({
  destination,
  userName,
  onExploreMore,
}: DestinationRevealPassProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadSuccess, setDownloadSuccess] = useState(false);
  const [downloadError, setDownloadError] = useState("");
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageError, setImageError] = useState(false);

  // Generate a stable local collectible serial pass identifier once
  const [serialCode] = useState(() => {
    const randomHex = Math.floor(100000 + Math.random() * 900000);
    return `OXD-${destination.id.slice(0, 3).toUpperCase()}-${randomHex}`;
  });

  const [issueDate] = useState(() => {
    return new Date().toLocaleDateString("en-US", {
      month: "short",
      day: "2-digit",
      year: "numeric",
    }).toUpperCase();
  });

  const displayName = userName.trim() || "Founding Explorer";

  const handleDownload = async () => {
    if (!cardRef.current || isDownloading) return;
    setIsDownloading(true);
    setDownloadError("");
    setDownloadSuccess(false);

    try {
      // Ensure any custom fonts or images have a moment to settle
      if (document.fonts) {
        await document.fonts.ready;
      }

      const dataUrl = await toPng(cardRef.current, {
        pixelRatio: 3, // High-resolution export (crisp 3x DPR)
        cacheBust: true,
        quality: 0.98,
        skipFonts: true,
        filter: (node) => {
          // Never include the download button or external UI in export
          return !(node as HTMLElement)?.classList?.contains("reveal-no-export");
        },
      });

      const sanitizedName = displayName
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "-")
        .replace(/-+/g, "-")
        .slice(0, 24);

      const link = document.createElement("a");
      link.download = `ONEX-DESTINY-${destination.name.replace(/\s+/g, "_")}-${sanitizedName}.png`;
      link.href = dataUrl;
      link.click();

      setDownloadSuccess(true);
      toast.success("Destination Pass Downloaded", { description: "High-resolution collectible pass saved to device." });
      setTimeout(() => setDownloadSuccess(false), 4500);
    } catch (err: any) {
      console.error("Card download export failed:", err);
      const msg = "Unable to generate image directly. You can take a screenshot or retry.";
      setDownloadError(msg);
      toast.error("Download Failed", { description: msg });
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div className="reveal-container">
      <style dangerouslySetInnerHTML={{ __html: `
        /* ================================================================
           ONE-X-DESTINY · PREMIUM DESTINATION REVEAL PASS
           Editorial luxury aesthetic, gold foil accents, collectible card
           ================================================================ */

        .reveal-container {
          width: 100%;
          max-width: 680px;
          margin: 0 auto;
          display: flex;
          flex-direction: column;
          align-items: center;
          position: relative;
        }

        /* ── Header Message & Aura ───────────────────────────── */
        .reveal-header-zone {
          text-align: center;
          margin-bottom: 24px;
          animation: revealFadeDown 0.8s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }

        .reveal-badge {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 6px 18px;
          background: rgba(199, 168, 107, 0.12);
          border: 1px solid rgba(199, 168, 107, 0.45);
          border-radius: 9999px;
          font-family: var(--font-mono, 'Geist Mono', monospace);
          font-size: 11px;
          font-weight: 600;
          letter-spacing: 0.22em;
          text-transform: uppercase;
          color: #C7A86B;
          margin-bottom: 12px;
          box-shadow: 0 4px 20px rgba(199, 168, 107, 0.15);
        }

        .reveal-badge-pulse {
          width: 6px;
          height: 6px;
          background: #C7A86B;
          border-radius: 50%;
          box-shadow: 0 0 10px #C7A86B;
          animation: revealPulse 2s infinite ease-in-out;
        }

        .reveal-title {
          font-family: var(--font-display, 'Cormorant Garamond', Georgia, serif);
          font-size: clamp(28px, 5.5vw, 42px);
          font-weight: 200;
          color: #062238;
          letter-spacing: -0.02em;
          line-height: 1.15;
          margin-bottom: 8px;
        }

        .reveal-subtitle {
          font-size: 14.5px;
          color: #4A6A80;
          letter-spacing: -0.01em;
          max-width: 480px;
          margin: 0 auto;
          line-height: 1.5;
        }

        /* ── Card Framing & 3D Perspective ──────────────────── */
        .reveal-card-stage {
          perspective: 1200px;
          width: 100%;
          max-width: 440px;
          margin: 0 auto 32px auto;
          position: relative;
        }

        .reveal-ambient-glow {
          position: absolute;
          inset: -20px;
          background: radial-gradient(circle at 50% 40%, rgba(199, 168, 107, 0.28) 0%, rgba(11, 53, 80, 0.15) 50%, transparent 80%);
          filter: blur(30px);
          z-index: 0;
          pointer-events: none;
          animation: revealGlowPulse 4s infinite ease-in-out alternate;
        }

        .reveal-card-art {
          position: relative;
          z-index: 1;
          width: 100%;
          aspect-ratio: 1 / 1.48;
          border-radius: 20px;
          overflow: hidden;
          background: #0B0A08;
          color: #E8E0D2;
          box-shadow:
            0 25px 60px -12px rgba(6, 34, 56, 0.45),
            0 12px 28px -6px rgba(11, 10, 8, 0.35),
            0 0 0 1px rgba(199, 168, 107, 0.35);
          animation: revealCardEntrance 1.1s cubic-bezier(0.16, 1, 0.3, 1) forwards;
          transform-origin: center bottom;
          display: flex;
          flex-direction: column;
          user-select: none;
        }

        /* Specular Foil Shimmer Sweep */
        .reveal-foil-shimmer {
          position: absolute;
          inset: 0;
          pointer-events: none;
          z-index: 20;
          background: linear-gradient(
            115deg,
            transparent 0%,
            transparent 35%,
            rgba(255, 255, 255, 0.18) 45%,
            rgba(199, 168, 107, 0.35) 50%,
            rgba(255, 255, 255, 0.15) 55%,
            transparent 65%,
            transparent 100%
          );
          opacity: 0.85;
          animation: revealShimmerSweep 5s infinite cubic-bezier(0.4, 0, 0.2, 1);
        }

        /* Card Inner Border & Guilloche Hairlines */
        .reveal-card-inner-frame {
          position: absolute;
          inset: 12px;
          border: 1px solid rgba(199, 168, 107, 0.38);
          border-radius: 12px;
          pointer-events: none;
          z-index: 15;
        }

        .reveal-corner {
          position: absolute;
          width: 14px;
          height: 14px;
          border-color: #C7A86B;
          pointer-events: none;
        }
        .reveal-corner-tl { top: -1px; left: -1px; border-top: 2px solid #C7A86B; border-left: 2px solid #C7A86B; }
        .reveal-corner-tr { top: -1px; right: -1px; border-top: 2px solid #C7A86B; border-right: 2px solid #C7A86B; }
        .reveal-corner-bl { bottom: -1px; left: -1px; border-bottom: 2px solid #C7A86B; border-left: 2px solid #C7A86B; }
        .reveal-corner-br { bottom: -1px; right: -1px; border-bottom: 2px solid #C7A86B; border-right: 2px solid #C7A86B; }

        /* Card Background Photo / Texture */
        .reveal-photo-layer {
          position: absolute;
          inset: 0;
          z-index: 2;
          overflow: hidden;
        }

        .reveal-img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          object-position: center;
          transform: scale(1.04);
          transition: transform 1.2s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.6s ease;
          opacity: 0.88;
        }

        .reveal-photo-layer::after {
          content: "";
          position: absolute;
          inset: 0;
          background: linear-gradient(
            180deg,
            rgba(11, 10, 8, 0.72) 0%,
            rgba(11, 10, 8, 0.25) 28%,
            rgba(11, 10, 8, 0.40) 58%,
            rgba(11, 10, 8, 0.94) 86%,
            #0B0A08 100%
          );
        }

        /* Fallback decorative art if image is loading / offline */
        .reveal-art-fallback {
          position: absolute;
          inset: 0;
          background: radial-gradient(circle at 50% 30%, ${destination.accentColor} 0%, ${destination.groundColor} 70%, #0B0A08 100%);
          opacity: 0.95;
        }

        /* ── Card Content Architecture ───────────────────────── */
        .reveal-card-body {
          position: relative;
          z-index: 10;
          height: 100%;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          padding: 24px 22px;
          box-sizing: border-box;
        }

        /* Top Bar */
        .reveal-top-bar {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 12px;
          border-bottom: 1px solid rgba(199, 168, 107, 0.25);
          padding-bottom: 10px;
        }

        .reveal-brand-tag {
          font-family: var(--font-mono, 'Geist Mono', monospace);
          font-size: 10.5px;
          font-weight: 600;
          letter-spacing: 0.24em;
          text-transform: uppercase;
          color: #E8E0D2;
          display: flex;
          align-items: center;
          gap: 6px;
        }

        .reveal-edition-tag {
          font-family: var(--font-mono, 'Geist Mono', monospace);
          font-size: 10px;
          letter-spacing: 0.16em;
          text-transform: uppercase;
          color: #C7A86B;
          text-align: right;
          line-height: 1.3;
        }

        /* Center / Destination Typography */
        .reveal-dest-center {
          margin-top: auto;
          margin-bottom: 12px;
        }

        .reveal-dest-region {
          font-family: var(--font-mono, 'Geist Mono', monospace);
          font-size: 10.5px;
          font-weight: 500;
          letter-spacing: 0.25em;
          text-transform: uppercase;
          color: #C7A86B;
          margin-bottom: 4px;
          display: flex;
          align-items: center;
          gap: 8px;
        }

        .reveal-dest-region::after {
          content: "";
          flex: 1;
          height: 1px;
          background: rgba(199, 168, 107, 0.4);
          max-width: 48px;
        }

        .reveal-dest-name {
          font-family: var(--font-display, 'Cormorant Garamond', Georgia, serif);
          font-size: clamp(34px, 8.5vw, 46px);
          font-weight: 200;
          color: #FFFFFF;
          line-height: 0.95;
          letter-spacing: -0.01em;
          text-transform: uppercase;
          text-shadow: 0 2px 14px rgba(0, 0, 0, 0.6);
          margin-bottom: 8px;
        }

        .reveal-dest-tagline {
          font-family: var(--font-display, 'Cormorant Garamond', Georgia, serif);
          font-style: italic;
          font-size: 15.5px;
          color: #E8E0D2;
          line-height: 1.25;
          margin-bottom: 10px;
          opacity: 0.92;
        }

        .reveal-dest-desc {
          font-family: var(--font-sans, 'Manrope', system-ui, sans-serif);
          font-size: 11.5px;
          color: #A39C8F;
          line-height: 1.5;
          letter-spacing: -0.01em;
          max-width: 95%;
          display: -webkit-box;
          -webkit-line-clamp: 3;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }

        /* Bottom Section: Personalisation & Stamp */
        .reveal-bottom-bar {
          border-top: 1px solid rgba(199, 168, 107, 0.25);
          padding-top: 12px;
          margin-top: 8px;
          display: flex;
          align-items: flex-end;
          justify-content: space-between;
          gap: 12px;
        }

        .reveal-user-block {
          display: flex;
          flex-direction: column;
          gap: 2px;
        }

        .reveal-user-lbl {
          font-family: var(--font-mono, 'Geist Mono', monospace);
          font-size: 8.5px;
          letter-spacing: 0.2em;
          text-transform: uppercase;
          color: #A39C8F;
        }

        .reveal-user-val {
          font-family: var(--font-sans, 'Manrope', system-ui, sans-serif);
          font-size: 13.5px;
          font-weight: 700;
          color: #FFFFFF;
          letter-spacing: -0.01em;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          max-width: 220px;
        }

        .reveal-meta-sub {
          font-family: var(--font-mono, 'Geist Mono', monospace);
          font-size: 8.5px;
          color: #C7A86B;
          letter-spacing: 0.1em;
          margin-top: 1px;
        }

        /* Embossed Authenticity Seal */
        .reveal-seal {
          width: 54px;
          height: 54px;
          border-radius: 50%;
          border: 1px dashed rgba(199, 168, 107, 0.65);
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          text-align: center;
          background: rgba(199, 168, 107, 0.08);
          box-shadow: inset 0 0 10px rgba(199, 168, 107, 0.15);
          flex-shrink: 0;
        }

        .reveal-seal-inner {
          font-family: var(--font-mono, 'Geist Mono', monospace);
          font-size: 6.5px;
          text-transform: uppercase;
          letter-spacing: 0.12em;
          color: #C7A86B;
          line-height: 1.15;
        }

        .reveal-seal-star {
          font-size: 9px;
          color: #C7A86B;
          margin-bottom: 1px;
        }

        /* ── Action Buttons & Status ─────────────────────────── */
        .reveal-action-panel {
          width: 100%;
          max-width: 440px;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 12px;
          animation: revealFadeUp 0.9s cubic-bezier(0.16, 1, 0.3, 1) 0.3s forwards;
          opacity: 0;
        }

        .reveal-btn-download {
          width: 100%;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 10px;
          background: linear-gradient(135deg, #C7A86B 0%, #B3904E 50%, #8A6D33 100%);
          color: #0B0A08;
          font-family: var(--font-sans, 'Manrope', system-ui, sans-serif);
          font-size: 14.5px;
          font-weight: 700;
          letter-spacing: 0.04em;
          padding: 15px 28px;
          border-radius: 9999px;
          border: none;
          cursor: pointer;
          box-shadow:
            0 10px 25px rgba(199, 168, 107, 0.35),
            0 2px 6px rgba(0, 0, 0, 0.12);
          transition: all 0.25s cubic-bezier(0.16, 1, 0.3, 1);
        }

        .reveal-btn-download:hover:not(:disabled) {
          transform: translateY(-2px);
          box-shadow:
            0 14px 32px rgba(199, 168, 107, 0.45),
            0 4px 10px rgba(0, 0, 0, 0.18);
        }

        .reveal-btn-download:active:not(:disabled) {
          transform: translateY(1px);
        }

        .reveal-btn-download:disabled {
          opacity: 0.75;
          cursor: wait;
        }

        .reveal-btn-secondary {
          background: transparent;
          color: #12577A;
          border: 1px solid rgba(26, 110, 150, 0.28);
          font-family: var(--font-sans, 'Manrope', system-ui, sans-serif);
          font-size: 13.5px;
          font-weight: 500;
          padding: 10px 20px;
          border-radius: 9999px;
          cursor: pointer;
          transition: all 0.2s;
          text-decoration: none;
          display: inline-flex;
          align-items: center;
          gap: 6px;
        }

        .reveal-btn-secondary:hover {
          background: #E3F3FB;
          border-color: rgba(92, 201, 214, 0.6);
        }

        .reveal-success-msg {
          font-size: 12.5px;
          color: #059669;
          font-weight: 500;
          display: flex;
          align-items: center;
          gap: 6px;
        }

        .reveal-error-msg {
          font-size: 12.5px;
          color: #DC2626;
          font-weight: 500;
        }

        /* ── Signature Micro-Footer ─────────────────────────── */
        .reveal-quote {
          margin-top: 16px;
          font-family: var(--font-display, 'Cormorant Garamond', Georgia, serif);
          font-style: italic;
          font-size: 15px;
          color: #5C564B;
          text-align: center;
        }

        /* ── Animations ─────────────────────────────────────── */
        @keyframes revealFadeDown {
          from { opacity: 0; transform: translateY(-16px); }
          to { opacity: 1; transform: translateY(0); }
        }

        @keyframes revealFadeUp {
          from { opacity: 0; transform: translateY(16px); }
          to { opacity: 1; transform: translateY(0); }
        }

        @keyframes revealCardEntrance {
          0% {
            opacity: 0;
            transform: scale(0.90) rotateX(10deg) translateY(24px);
          }
          60% {
            opacity: 1;
            transform: scale(1.01) rotateX(-2deg) translateY(-2px);
          }
          100% {
            opacity: 1;
            transform: scale(1) rotateX(0deg) translateY(0);
          }
        }

        @keyframes revealPulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.4; transform: scale(0.85); }
        }

        @keyframes revealGlowPulse {
          0% { transform: scale(0.96); opacity: 0.7; }
          100% { transform: scale(1.06); opacity: 1; }
        }

        @keyframes revealShimmerSweep {
          0% { transform: translateX(-140%); }
          25% { transform: translateX(140%); }
          100% { transform: translateX(140%); }
        }

        /* ── Accessibility: prefers-reduced-motion ───────────── */
        @media (prefers-reduced-motion: reduce) {
          .reveal-header-zone,
          .reveal-card-art,
          .reveal-action-panel,
          .reveal-foil-shimmer,
          .reveal-ambient-glow {
            animation: none !important;
            transition: none !important;
            transform: none !important;
            opacity: 1 !important;
          }
        }
      `}} />

      {/* 1. Elegant Reveal Header */}
      <div className="reveal-header-zone">
        <div className="reveal-badge">
          <span className="reveal-badge-pulse" />
          <span>YOUR DESTINATION REVEAL</span>
        </div>
        <h2 className="reveal-title">
          Your next extraordinary experience awaits.
        </h2>
        <p className="reveal-subtitle">
          A personalized invitation pass to one of India&apos;s most breathtaking sanctuaries.
        </p>
      </div>

      {/* 2. The Collectible Destination Pass (Targeted for High-Res Image Export) */}
      <div className="reveal-card-stage">
        <div className="reveal-ambient-glow" />

        <div
          ref={cardRef}
          id="destination-card-element"
          className="reveal-card-art"
          data-destination-id={destination.id}
        >
          {/* Holographic foil shimmer sweep */}
          <div className="reveal-foil-shimmer" />

          {/* Ornamental Inner Hairline Frame & Corner Brackets */}
          <div className="reveal-card-inner-frame">
            <span className="reveal-corner reveal-corner-tl" />
            <span className="reveal-corner reveal-corner-tr" />
            <span className="reveal-corner reveal-corner-bl" />
            <span className="reveal-corner reveal-corner-br" />
          </div>

          {/* Background Visual Layer (Photographic Asset with Vector Fallback) */}
          <div className="reveal-photo-layer">
            <div className="reveal-art-fallback" />
            {!imageError && (
              <img
                src={destination.imageUrl}
                alt={`${destination.name}, ${destination.region}`}
                className="reveal-img"
                crossOrigin="anonymous"
                onLoad={() => setImageLoaded(true)}
                onError={() => setImageError(true)}
              />
            )}
          </div>

          {/* Card Content Architecture */}
          <div className="reveal-card-body">
            {/* Top Bar: Brand & Edition Code */}
            <div className="reveal-top-bar">
              <div className="reveal-brand-tag">
                <span>✦</span>
                <span>ONE-X-DESTINY</span>
              </div>
              <div className="reveal-edition-tag">
                <div>COLLECTIBLE PASS</div>
                <div style={{ color: "#E8E0D2", fontWeight: 700 }}>{destination.editionCode}</div>
              </div>
            </div>

            {/* Center: Destination Typography */}
            <div className="reveal-dest-center">
              <div className="reveal-dest-region">
                <span>{destination.region.toUpperCase()}</span>
                <span>·</span>
                <span>INDIA</span>
              </div>
              <h3 className="reveal-dest-name">{destination.name}</h3>
              <div className="reveal-dest-tagline">{destination.tagline}</div>
              <p className="reveal-dest-desc">{destination.description}</p>
            </div>

            {/* Bottom Bar: Personalized Explorer Details & Seal */}
            <div className="reveal-bottom-bar">
              <div className="reveal-user-block">
                <span className="reveal-user-lbl">FOUNDING EXPLORER PASS ISSUED TO</span>
                <span className="reveal-user-val">{displayName}</span>
                <div className="reveal-meta-sub">
                  <span>{serialCode}</span>
                  <span style={{ margin: "0 5px", opacity: 0.5 }}>·</span>
                  <span>{destination.coordinates}</span>
                </div>
              </div>

              {/* Authenticity Stamp */}
              <div className="reveal-seal" title="Authenticated Founding Pass">
                <span className="reveal-seal-star">✦</span>
                <span className="reveal-seal-inner">
                  ONE-X<br />
                  PASS<br />
                  {issueDate.slice(-4)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Action Panel: Download High-Res Image & Secondary Actions */}
      <div className="reveal-action-panel reveal-no-export">
        <button
          type="button"
          onClick={handleDownload}
          disabled={isDownloading}
          className="reveal-btn-download"
          aria-label="Download your digital destination card"
        >
          {isDownloading ? (
            <>
              <span style={{ animation: "revealPulse 1s infinite" }}>⏳</span>
              <span>Rendering High-Resolution Pass...</span>
            </>
          ) : (
            <>
              <span>✦</span>
              <span>Save Your Destination Card</span>
            </>
          )}
        </button>

        {downloadSuccess && (
          <div className="reveal-success-msg">
            <span>✓</span>
            <span>Destination card saved to your device in high resolution!</span>
          </div>
        )}

        {downloadError && (
          <div className="reveal-error-msg">
            <span>⚠️</span>
            <span>{downloadError}</span>
          </div>
        )}

        <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
          {onExploreMore && (
            <button
              type="button"
              onClick={onExploreMore}
              className="reveal-btn-secondary"
            >
              ← Back to Overview
            </button>
          )}
        </div>

        <p className="reveal-quote">
          &ldquo;Your story starts somewhere extraordinary.&rdquo;
        </p>
      </div>
    </div>
  );
}
