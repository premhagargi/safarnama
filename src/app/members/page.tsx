import type { Metadata } from "next";
import Link from "next/link";
import { MembersRoom } from "@/components/members/MembersRoom";
import { Photo } from "@/components/media/Photo";
import { Reveal } from "@/components/scroll/primitives";

export const metadata: Metadata = {
  title: "The Members' Room",
  description: "Sign in to ONEX DESTINY to see your Club standing, journey credit and the evenings open to you.",
  robots: { index: false, follow: true },
};

export default function MembersPage() {
  return (
    <section className="surface-night relative isolate min-h-[100svh] overflow-hidden">
      <div className="absolute inset-0 -z-20">
        <Photo src="/media/home/the-pour" priority position="70% center" />
      </div>
      <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-r from-night-900 via-night-900/90 to-night-900/40" />
      <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-night-900 via-transparent to-night-900/40" />

      <div className="wrap grid items-start gap-12 pb-20 pt-32 lg:grid-cols-[1fr_minmax(0,540px)] lg:gap-24 lg:pb-28 lg:pt-44">
        <Reveal className="grid content-start gap-6 lg:sticky lg:top-40">
          <p data-reveal-item className="t-meta flex items-center gap-2.5 text-champagne">
            <span className="h-1.5 w-1.5 rounded-full bg-champagne" />
            The Members&rsquo; Room
          </p>
          <h1 data-reveal-item className="t-display-l">
            The door is <em className="italic text-champagne">already open.</em>
          </h1>
          <p data-reveal-item className="measure t-body-l text-ivory/80">
            Your standing, your journey credit and the evenings set aside for members — kept against the phone number
            you travel with.
          </p>
          <p data-reveal-item className="text-[0.9375rem] text-ivory-muted">
            Not a member yet?{" "}
            <Link href="/club/#join" className="text-ivory underline underline-offset-4">
              Request an invitation
            </Link>{" "}
            or{" "}
            <Link href="/gatherings/" className="text-ivory underline underline-offset-4">
              come to a Gathering
            </Link>
            .
          </p>
        </Reveal>
        <div className="border border-night-line bg-night-900/85 p-6 backdrop-blur-md sm:p-9">
          <MembersRoom />
        </div>
      </div>
    </section>
  );
}
