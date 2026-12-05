"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import { Reveal } from "@/components/scroll/primitives";
import { Logo, BrandIcon } from "@/components/brand/Logo";

export function ClubHero() {
  const cardRef = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState({ x: 0, y: 0, rx: 0, ry: 0 });
  const [isHovered, setIsHovered] = useState(false);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const px = (x / rect.width) * 2 - 1;
    const py = (y / rect.height) * 2 - 1;

    setCoords({
      x,
      y,
      rx: -py * 12,
      ry: px * 14,
    });
  };

  const handleMouseLeave = () => {
    setIsHovered(false);
    setCoords({ x: 0, y: 0, rx: 0, ry: 0 });
  };

  return (
    <section className="surface-paper relative isolate overflow-hidden border-b border-paper-line pt-16 pb-20 sm:pt-20 sm:pb-24 lg:pt-24 lg:pb-28">
      <div className="wrap grid gap-14 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
        {/* Left Column: Editorial Headline & Manifesto Kicker */}
        <Reveal className="grid gap-7">
          <div data-reveal-item className="flex items-center gap-2.5">
            <span className="h-1.5 w-1.5 rounded-full bg-crimson animate-pulse" />
            <p className="t-meta tracking-[0.16em] text-crimson uppercase">
              The ONEX Club · Private Membership
            </p>
          </div>

          <h1 data-reveal-item className="t-display-l leading-[1.08] text-ink">
            The ONEX Club. <br />
            <em className="font-normal italic text-crimson">Membership earned on the road.</em>
          </h1>

          <p
            data-reveal-item
            className="measure text-[1.0625rem] leading-relaxed text-ink-soft"
          >
            Private access for deliberate travellers. Priority booking on hosted group departures,
            ₹5,000 credit per journey, and intimate cohorts strictly capped at 8–12.
          </p>

          <div data-reveal-item className="flex flex-col gap-3.5 pt-2 sm:flex-row sm:items-center">
            <a href="#join" className="btn btn-crimson text-center">
              Request an Invitation
            </a>
            <a href="#status" className="btn btn-ghost-paper text-center">
              Check Member Status
            </a>
          </div>

          <div
            data-reveal-item
            className="flex items-center gap-6 border-t border-paper-line pt-6 text-[0.8125rem] text-ink-muted"
          >
            <div>
              <span className="font-[family-name:var(--font-mono)] font-semibold text-ink">01</span>
              <p className="text-[0.75rem]">Automatic at 1 Trip</p>
            </div>
            <div className="h-4 w-px bg-paper-line" />
            <div>
              <span className="font-[family-name:var(--font-mono)] font-semibold text-ink">₹5,000</span>
              <p className="text-[0.75rem]">Journey Credit per Trip</p>
            </div>
            <div className="h-4 w-px bg-paper-line" />
            <div>
              <span className="font-[family-name:var(--font-mono)] font-semibold text-ink">8–12</span>
              <p className="text-[0.75rem]">Max Cohort Size</p>
            </div>
          </div>
        </Reveal>

        {/* Right Column: Interactive 3D Solid Milled Brass Pass */}
        <div className="relative mx-auto w-full max-w-md perspective-[1000px]">
          <div
            ref={cardRef}
            onMouseEnter={() => setIsHovered(true)}
            onMouseMove={handleMouseMove}
            onMouseLeave={handleMouseLeave}
            style={{
              transform: isHovered
                ? `rotateX(${coords.rx}deg) rotateY(${coords.ry}deg) scale3d(1.02, 1.02, 1.02)`
                : "rotateX(6deg) rotateY(-8deg)",
              transition: isHovered ? "transform 0.1s ease-out" : "transform 0.6s cubic-bezier(0.16, 1, 0.3, 1)",
            }}
            className="group relative aspect-[1.58/1] w-full rounded-2xl border border-champagne/40 bg-gradient-to-br from-[#2a241b] via-[#1a1712] to-[#0f0d0a] p-7 shadow-2xl transition-shadow duration-500 hover:shadow-[0_20px_50px_rgba(199,168,107,0.18)]"
          >
            {/* Dynamic Milled Brass Sheen Overlay */}
            {isHovered && (
              <div
                className="pointer-events-none absolute inset-0 rounded-2xl opacity-40 transition-opacity"
                style={{
                  background: `radial-gradient(circle 320px at ${coords.x}px ${coords.y}px, rgba(235, 209, 150, 0.35), transparent 70%)`,
                }}
              />
            )}

            {/* Subtle Metallic Corner Screws */}
            <span className="absolute top-3 left-3 h-1.5 w-1.5 rounded-full border border-champagne/30 bg-night-900" />
            <span className="absolute top-3 right-3 h-1.5 w-1.5 rounded-full border border-champagne/30 bg-night-900" />
            <span className="absolute bottom-3 left-3 h-1.5 w-1.5 rounded-full border border-champagne/30 bg-night-900" />
            <span className="absolute bottom-3 right-3 h-1.5 w-1.5 rounded-full border border-champagne/30 bg-night-900" />

            {/* Card Content */}
            <div className="relative flex h-full flex-col justify-between">
              {/* Card Header */}
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-[family-name:var(--font-mono)] text-[0.625rem] tracking-[0.24em] text-champagne uppercase">
                    The Fellowship Pass
                  </p>
                  <div className="mt-1.5">
                    <Logo tone="night" size="sm" asLink={false} />
                  </div>
                </div>
                <div className="grid h-10 w-10 place-items-center rounded-full border border-champagne/40 bg-champagne/10 p-1.5">
                  <BrandIcon tone="night" size={24} />
                </div>
              </div>

              {/* Card Center: Member ID & Status */}
              <div className="grid gap-1">
                <p className="font-[family-name:var(--font-mono)] text-[0.6875rem] uppercase tracking-[0.14em] text-ivory-muted">
                  Member Number
                </p>
                <p className="font-[family-name:var(--font-mono)] text-[1.375rem] font-semibold tracking-[0.18em] text-champagne">
                  OXD · M · 0084
                </p>
              </div>

              {/* Card Footer: Tier, Coordinates & Issuance */}
              <div className="flex items-end justify-between border-t border-champagne/20 pt-3">
                <div>
                  <p className="text-[0.625rem] uppercase tracking-wider text-ivory-muted">Tier Status</p>
                  <p className="text-[0.8125rem] font-medium text-ivory">Active Member</p>
                </div>
                <div className="text-right">
                  <p className="font-[family-name:var(--font-mono)] text-[0.625rem] text-ivory-muted">
                    32.2274° N · 78.0718° E
                  </p>
                  <p className="font-[family-name:var(--font-mono)] text-[0.6875rem] uppercase tracking-wider text-champagne">
                    Batch Nº 001
                  </p>
                </div>
              </div>
            </div>
          </div>

          <p className="mt-4 text-center font-[family-name:var(--font-mono)] text-[0.6875rem] uppercase tracking-widest text-ink-muted">
            Solid milled brass pass · Issued on your 1st completed trip
          </p>
        </div>
      </div>
    </section>
  );
}
