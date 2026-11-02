"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import { Reveal } from "@/components/scroll/primitives";
import { Logo } from "@/components/brand/Logo";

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
    <section className="surface-night relative isolate overflow-hidden pt-32 pb-24 sm:pt-36 sm:pb-28 lg:pt-44 lg:pb-36">
      {/* Background Hero Image with atmospheric vignette & natural bottom fade */}
      <div className="absolute inset-0 -z-20 overflow-hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/media/club-hero-bg.webp"
          alt="The ONEX Club"
          className="h-full w-full object-cover object-center opacity-85 sm:opacity-90 contrast-105"
        />
        {/* Directional darkening on the left to keep editorial text legible */}
        <div className="absolute inset-0 bg-gradient-to-r from-night-900/95 via-night-900/60 to-transparent lg:w-3/4" />
        <div className="absolute inset-0 bg-gradient-to-t from-transparent via-transparent to-night-900/40" />

        {/* Natural bottom harmonic bleed — deep multi-stop fade into surface-night */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-64 sm:h-80 lg:h-96 bg-gradient-to-b from-transparent via-night-900/40 via-night-900/80 to-night-900" />
      </div>

      {/* Ambient background atmosphere */}
      <div
        aria-hidden
        className="atmosphere absolute inset-0 -z-10 opacity-60"
        style={{
          ["--a" as string]: "#c7a86b",
          ["--g" as string]: "#0b0a08",
        }}
      />

      <div className="wrap grid gap-14 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
        {/* Left Column: Editorial Headline & Manifesto Kicker */}
        <Reveal className="grid gap-7">
          <div data-reveal-item className="flex items-center gap-2.5">
            <span className="h-1.5 w-1.5 rounded-full bg-champagne animate-pulse" />
            <p className="t-meta tracking-[0.16em] text-champagne uppercase">
              The ONEX Club · Private Membership
            </p>
          </div>

          <h1 data-reveal-item className="t-display-l leading-[1.08]">
            For those who travel slowly, <br />
            <em className="font-normal italic text-champagne">notice details, and return often.</em>
          </h1>

          <p
            data-reveal-item
            className="measure text-[1.0625rem] leading-relaxed text-ivory/85"
          >
            Membership is never bought. It is earned on the road with your first completed journey,
            or extended by personal invitation to our founding cohort. Real privileges, small cohorts
            of 8–12, unlisted seasonal departures, and a physical brass tag that stays on your bag.
          </p>

          <div data-reveal-item className="flex flex-col gap-3.5 pt-2 sm:flex-row sm:items-center">
            <a href="#join" className="btn btn-primary-night text-center">
              Request an Invitation
            </a>
            <a href="#status" className="btn btn-ghost-night text-center">
              Check Member Status
            </a>
          </div>

          <div
            data-reveal-item
            className="flex items-center gap-6 border-t border-night-line pt-6 text-[0.8125rem] text-ivory-muted"
          >
            <div>
              <span className="font-[family-name:var(--font-mono)] font-semibold text-ivory">01</span>
              <p className="text-[0.75rem]">Automatic at 1 Trip</p>
            </div>
            <div className="h-4 w-px bg-night-line" />
            <div>
              <span className="font-[family-name:var(--font-mono)] font-semibold text-ivory">₹5,000</span>
              <p className="text-[0.75rem]">Journey Credit per Trip</p>
            </div>
            <div className="h-4 w-px bg-night-line" />
            <div>
              <span className="font-[family-name:var(--font-mono)] font-semibold text-ivory">8–12</span>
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
                  <p className="font-[family-name:var(--font-display)] text-[1.25rem] font-light tracking-wide text-ivory">
                    ONE-X-DESTINY
                  </p>
                </div>
                <div className="grid h-10 w-10 place-items-center rounded-full border border-champagne/40 bg-champagne/10">
                  <span className="font-[family-name:var(--font-display)] text-[0.875rem] font-bold text-champagne">
                    01
                  </span>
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

          <p className="mt-4 text-center font-[family-name:var(--font-mono)] text-[0.6875rem] uppercase tracking-widest text-ivory-muted">
            Solid milled brass pass · Issued on your 1st completed trip
          </p>
        </div>
      </div>
    </section>
  );
}
