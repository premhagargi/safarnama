import Link from "next/link";
import { ScoutApply } from "@/components/scouts/ScoutApply";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { Faq } from "@/components/ui/Faq";
import { Rows, SplitSection } from "@/components/ui/Rows";
import { DESTINATIONS } from "@/data/destinations";
import type { FaqItem } from "@/data/types";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "One X Destiny Scouts — a travel internship for students",
  description:
    "Become a One X Destiny Scout: share trips you believe in with a personal link and QR code, earn points only for real travelled seats, and earn trips and a verifiable certificate. Never cash.",
  path: "/scouts/",
});

const STEPS = [
  ["You share", "Send your link or show your QR code, for the whole site or for one trip."],
  ["They look", "If they save their details, they're your lead for 30 days, on any device."],
  ["They book", "On the One X Destiny site. You're credited automatically when their payment is verified."],
  ["They travel", "When they complete the trip, your points become final."],
] as const;

const RULES = [
  ["Fair credit", "Each booking credits one Scout, by a fixed order: a code typed at checkout, then your link, then who brought the lead. Never your own booking."],
  ["Only real trips count", "Points come from paid seats, and more when travellers complete the trip. Clicks, leads and messages score nothing. Refunds take points back."],
  ["A fair board", "You see the top 10, your own row, and the gap to the person above you. Nobody sees anyone else's rewards."],
  ["Travel, not cash", "Enough travelled seats earn a free trip, a Scout Pass. Each season ends with a certificate anyone can verify."],
  ["Privacy", "You see first names of people you brought, never their full details, and you can't export them."],
  ["No money through you", "Every booking is paid on the One X Destiny website. You never collect payment from anyone."],
] as const;

const POINTS = [
  ["A paid seat on a tour", "10 per seat", "Added when they pay"],
  ["A paid seat on a vacation", "15 per seat", "Added when they pay"],
  ["They finish the trip", "10 more per person", "Seat points become final"],
  ["The booking is cancelled", "Points taken back", ""],
  ["20 travelled seats in a season", "A free trip, the Scout Pass", "Given by the team"],
];

const FAQ: FaqItem[] = [
  { q: "Is this paid?", a: "Not in cash. Rewards are travel: enough travelled seats earn a free trip, and every season ends with a certificate. The numbers on this page are the current proposal and may be tuned before the first season closes." },
  { q: "Who can apply?", a: "College students and recent graduates. We read every application." },
  { q: "How do I get in once I'm accepted?", a: "The team creates your account and sends you a temporary password. Sign in, and the trail takes you through a short onboarding, then hands you your link and QR code." },
  { q: "Do I need a big following?", a: "No. One honest recommendation to the right friend beats a hundred broadcasts. The voice quiz in the onboarding is built around that." },
  { q: "Can I collect payment for friends?", a: "Never. Every booking is paid on the website, which is what keeps both you and your friends safe." },
];

const primary = "inline-flex min-h-12 items-center rounded-full bg-crimson px-6 text-base font-semibold text-white transition-colors hover:bg-crimson-deep lg:min-h-14 lg:px-8";

export default function ScoutsPage() {
  return (
    <>
      <section className="bg-paper-0">
        <div className="oxd-hero bg-rose-soft">
          <div className="wrap grid items-center gap-10 px-5 pb-20 pt-3 md:px-8 lg:grid-cols-[1.15fr_0.85fr] lg:gap-20 lg:pb-32 lg:pt-8 xl:px-14">
            <div>
              <Breadcrumbs tone="paper" items={[{ name: "Scouts", href: "/scouts/" }]} />
              <h1 className="mt-3 max-w-[15ch] text-[clamp(2rem,8.6vw,2.625rem)] font-bold leading-[1.06] tracking-[-0.034em] text-ink lg:mt-6 lg:text-[clamp(2.75rem,4.1vw,3.75rem)] lg:leading-[1.02]">
                Share trips you believe in. Earn trips of your own.
              </h1>
              <p className="mt-3 max-w-[48ch] text-base leading-relaxed text-ink-soft lg:mt-5 lg:text-lg">
                Scouts are college students who help people find the right trip. When someone you sent books and travels, you earn points towards a free one.
              </p>
              <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3 lg:mt-8">
                <a href="#apply" className={primary}>Apply to be a Scout</a>
                <Link href="/scouts/enter/" className="inline-flex min-h-12 items-center text-base font-semibold text-ink underline decoration-ink/30 underline-offset-[6px] transition-colors hover:decoration-ink">
                  I&rsquo;m a Scout, sign in
                </Link>
              </div>
            </div>
            {/* The Scout's passport: a stamp for each place. */}
            <div aria-hidden className="mx-auto grid w-full max-w-[400px] rotate-2 grid-cols-3 gap-4 rounded-[28px] bg-paper-0 p-6 shadow-[0_28px_50px_-22px_rgb(28_27_33/0.4)]">
              {DESTINATIONS.slice(0, 6).map((d, i) => (
                <div key={d.slug} className={`stamp ${i % 2 ? "stamp--on" : ""}`} style={{ ["--r" as string]: `${[-9, 6, -5, 8, -7, 4][i]}deg` }}>
                  <span className="grid justify-items-center gap-0.5 text-center text-[0.6875rem] font-semibold leading-tight">
                    <span className="tnum text-base">{d.number}</span>
                    {d.city.split(" ")[0]}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <SplitSection id="works" title="How it works">
        <Rows items={STEPS} ordered />
      </SplitSection>

      <section aria-labelledby="points-h" className="bg-paper-0">
        <div className="oxd-hill bg-honey-soft">
          <div className="wrap grid gap-6 px-5 py-20 md:px-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-24 lg:py-32 xl:px-14">
            <div className="grid content-start gap-3">
              <h2 id="points-h" className="h-section text-ink">What a seat is worth</h2>
              <p className="max-w-[40ch] text-base leading-normal text-ink-soft lg:text-lg">These numbers are a proposal, and may change before the first season closes.</p>
            </div>
            <ul className="grid">
              {POINTS.map(([what, points, when]) => (
                <li key={what} className="flex items-baseline justify-between gap-6 border-b border-ink/10 py-4 first:pt-0 last:border-b-0">
                  <span>
                    <span className="block text-lg font-semibold leading-snug tracking-[-0.015em] text-ink">{what}</span>
                    {when ? <span className="block text-base leading-snug text-ink-soft">{when}</span> : null}
                  </span>
                  <span className="tnum max-w-[11rem] flex-none text-right text-lg font-semibold leading-snug text-ink">{points}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <SplitSection id="rules" title="The rules">
        <Rows items={RULES} />
      </SplitSection>

      <section id="apply" aria-labelledby="apply-h" className="scroll-mt-20 bg-paper-0">
        <div className="oxd-hill bg-sage-soft">
          <div className="wrap grid items-start gap-8 px-5 py-20 md:px-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-24 lg:py-32 xl:px-14">
            <div className="grid content-start gap-3">
              <h2 id="apply-h" className="h-section text-ink">Tell us a little about you</h2>
              <p className="max-w-[40ch] text-lg leading-normal text-ink-soft">
                We read every application. If it&rsquo;s a yes, we send you a temporary password, and a short welcome in five steps ends with your own link.
              </p>
            </div>
            <div className="rounded-[28px] bg-paper-0 p-5 sm:p-8"><ScoutApply /></div>
          </div>
        </div>
      </section>

      <SplitSection id="faq" title="Questions about Scouts">
        <Faq items={FAQ} />
      </SplitSection>
    </>
  );
}
