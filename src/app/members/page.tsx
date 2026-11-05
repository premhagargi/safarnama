import type { Metadata } from "next";
import { MembersRoom } from "@/components/members/MembersRoom";
import { Photo } from "@/components/media/Photo";
import { ClubDeskModal } from "@/components/club/ClubDeskModal";

export const metadata: Metadata = {
  title: "The Members' Room — ONEX DESTINY",
  description: "Sign in to access your Club standing, journey credits, and private member departures.",
  robots: { index: false, follow: true },
};

export default function MembersPage() {
  return (
    <section className="surface-night relative isolate min-h-[100svh] flex flex-col justify-center items-center overflow-hidden px-4 sm:px-6 py-24 sm:py-28">
      {/* Background with luxury atmospheric dark vignette */}
      <div className="absolute inset-0 -z-20">
        <Photo src="/media/home/the-pour" priority position="70% center" />
      </div>
      <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-b from-night-900/85 via-night-900/75 to-night-900/95" />
      <div aria-hidden className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_center,transparent_0%,rgba(11,10,8,0.7)_100%)]" />

      <div className="relative z-10 w-full max-w-xl mx-auto flex flex-col items-center">
        {/* Subtle, clutter-free header */}
        <div className="mb-7 text-center">
          <p className="t-meta inline-flex items-center gap-2 text-champagne text-[0.6875rem] uppercase tracking-[0.2em] mb-2">
            <span className="h-1.5 w-1.5 rounded-full bg-champagne animate-pulse" />
            The Members&rsquo; Room
          </p>
          <h1 className="font-[family-name:var(--font-display)] text-3xl sm:text-4xl md:text-[2.65rem] font-extralight text-ivory tracking-tight">
            Private Access
          </h1>
        </div>

        {/* The Card */}
        <div className="w-full rounded-2xl border border-white/10 bg-night-900/80 p-6 sm:p-8 backdrop-blur-xl shadow-2xl shadow-black/80 ring-1 ring-white/5 transition-all">
          <MembersRoom />
        </div>
      </div>

      {/* Global modal listener for invitation requests and status lookups */}
      <ClubDeskModal />
    </section>
  );
}
