import Link from "next/link";
import { ScoutApply } from "@/components/scouts/ScoutApply";
import { Reveal } from "@/components/scroll/primitives";
import { Faq } from "@/components/ui/Faq";
import { Icon } from "@/components/ui/Icon";
import { DESTINATIONS } from "@/data/destinations";
import type { FaqItem } from "@/data/types";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "ONEX Scouts — a travel internship for students",
  description:
    "Become an ONEX Scout: share trips you believe in with a personal link and QR code, earn points only for real travelled seats, and earn trips and a verifiable certificate. Never cash.",
  path: "/scouts/",
});

const STEPS = [
  ["Share", "Send your link or show your QR code, for ONEX in general or for one trip."],
  ["They look", "If they save their details, they're your lead for 30 days, on any device."],
  ["They book", "On the ONEX site. You're credited automatically when their payment is verified."],
  ["They travel", "When they complete the trip, your points become final."],
];

const RULES = [
  ["Fair credit", "Each booking credits one Scout, by a fixed order: a code typed at checkout, then your link, then who brought the lead. Never your own booking."],
  ["Real results only", "Points come from paid seats, and more when travellers complete the trip. Clicks, leads and messages score nothing. Refunds take points back."],
  ["A board that motivates", "You see the top 10, your own row, and the gap to the person above you. Nobody sees anyone else's rewards."],
  ["Travel, not cash", "Enough travelled seats earn a free trip, a Scout Pass. Each season ends with a certificate anyone can verify."],
  ["Privacy", "You see first names of people you brought, never their full details, and you can't export them."],
  ["No money through you", "Every booking is paid on the ONEX website. You never collect payment from anyone."],
];

const POINTS = [
  ["Paid seat on a Tour", "10 per seat", "Credited at payment"],
  ["Paid seat on a Vacation", "15 per seat", "Credited at payment"],
  ["Traveller completes the trip", "+10 per traveller", "Seat points become final"],
  ["Booking cancelled or refunded", "All points reversed", "n/a"],
  ["Scout Pass", "At 20 travelled seats in a season", "Issued by the team"],
];

const TRAIL = ["Check in", "Choose a trail", "Find your voice", "Know the rules", "Take the pledge"];

const FAQ: FaqItem[] = [
  { q: "Is this paid?", a: "Not in cash. Rewards are travel: enough travelled seats earn a free trip, and every season ends with a certificate. The numbers on this page are the current proposal and may be tuned before the first season closes." },
  { q: "Who can apply?", a: "College students and recent graduates. We read every application." },
  { q: "How do I get in once I'm accepted?", a: "The team creates your account and sends you a temporary password. Sign in, and the trail takes you through a short onboarding, then hands you your link and QR code." },
  { q: "Do I need a big following?", a: "No. One honest recommendation to the right friend beats a hundred broadcasts. The voice quiz in the onboarding is built around that." },
  { q: "Can I collect payment for friends?", a: "Never. Every booking is paid on the website, which is what keeps both you and your friends safe." },
];

export default function ScoutsPage() {
  return (
    <>
      {/* Hero: the passport, stamped */}
      <section className="surface-paper relative isolate overflow-hidden border-b border-paper-line">
        <div className="wrap grid gap-14 py-16 lg:grid-cols-[1.2fr_0.8fr] lg:items-center lg:py-24">
          <Reveal className="grid gap-7">
            <p data-reveal-item className="t-meta text-crimson">ONEX Scouts · For college students</p>
            <h1 data-reveal-item className="t-display-l text-ink">
              Share trips you believe in. <em className="font-normal italic text-crimson">Earn trips of your own.</em>
            </h1>
            <p data-reveal-item className="measure text-[1.0625rem] leading-relaxed text-ink-soft">
              Scouts are college interns who help people find the right trip. You get a personal link and QR code; when someone you sent books and travels, you earn points toward free trips and a certificate. And you start by getting your passport stamped.
            </p>
            <div data-reveal-item className="flex flex-col gap-3 sm:flex-row">
              <Link href="#apply" className="btn btn-crimson">Apply to be a Scout</Link>
              <Link href="/scouts/enter/" className="btn btn-ghost-paper">I&rsquo;m a Scout: enter the trail</Link>
            </div>
          </Reveal>

          {/* The passport, drawn in CSS: destination stamps */}
          <div aria-hidden className="relative mx-auto grid w-full max-w-sm grid-cols-3 gap-4 rounded-3xl border border-paper-line bg-paper-0 p-6 shadow-xs">
            {DESTINATIONS.slice(0, 6).map((d, i) => (
              <div key={d.slug} className={`stamp ${i % 2 ? "stamp--on" : ""}`} style={{ ["--r" as string]: `${[-9, 6, -5, 8, -7, 4][i]}deg` }}>
                <span className="grid justify-items-center gap-0.5 text-center font-[family-name:var(--font-mono)] text-[0.5625rem] uppercase leading-tight tracking-wider">
                  <span className="text-[1rem] tracking-normal">{d.number}</span>
                  {d.city.split(" ")[0]}
                </span>
              </div>
            ))}
            <p className="t-meta col-span-3 mt-2 text-center text-ink-muted">Scout passport</p>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="surface-paper section">
        <div className="wrap grid gap-12">
          <Reveal className="grid gap-5">
            <p data-reveal-item className="t-meta text-brass">How it works</p>
            <h2 data-reveal-item className="t-display-m">Four steps, <em className="font-normal italic">all automatic.</em></h2>
          </Reveal>
          <ol className="grid gap-px overflow-hidden rounded-3xl border border-paper-line bg-paper-line md:grid-cols-4">
            {STEPS.map(([k, v], i) => (
              <li key={k} className="grid content-start gap-3 bg-paper-0 p-6">
                <span className="font-[family-name:var(--font-mono)] text-[1.75rem] leading-none text-brass">{String(i + 1).padStart(2, "0")}</span>
                <h3 className="t-heading-m">{k}</h3>
                <p className="text-[0.9375rem] text-ink-muted">{v}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* The trail */}
      <section className="surface-paper bg-paper-100/50 section border-y border-paper-line">
        <div className="wrap grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-24">
          <Reveal className="grid content-start gap-5">
            <p data-reveal-item className="t-meta text-crimson">The onboarding</p>
            <h2 data-reveal-item className="t-display-m text-ink">Not a form. <em className="font-normal italic text-crimson">A passport.</em></h2>
            <p data-reveal-item className="measure text-ink-muted">Five short stages, a little XP, one quiz that is secretly the whole rulebook, and a pledge. At the end the stamps land and your link goes live.</p>
          </Reveal>
          <Reveal as="ol" stagger={0.1} className="grid border-t border-paper-line">
            {TRAIL.map((t, i) => (
              <li key={t} data-reveal-item className="flex items-center gap-5 border-b border-paper-line py-5">
                <span className="stamp w-12 flex-none font-[family-name:var(--font-mono)] text-[0.75rem]" style={{ ["--r" as string]: `${[-8, 5, -4, 7, -6][i]}deg` }}>{String(i + 1).padStart(2, "0")}</span>
                <span className="font-[family-name:var(--font-display)] text-[1.75rem] font-normal leading-none text-ink">{t}</span>
              </li>
            ))}
          </Reveal>
        </div>
      </section>

      {/* Rules */}
      <section className="surface-paper section">
        <div className="wrap grid gap-14 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
          <Reveal className="grid content-start gap-5">
            <p data-reveal-item className="t-meta text-brass">The rules</p>
            <h2 data-reveal-item className="t-display-m">Six rules, <em className="font-normal italic">stated plainly.</em></h2>
          </Reveal>
          <ul className="grid border-t border-ink/80">
            {RULES.map(([k, v], i) => (
              <li key={k} className="grid gap-1 border-b border-paper-line py-5 sm:grid-cols-[48px_190px_1fr] sm:items-baseline sm:gap-6">
                <span className="t-meta text-brass">{String(i + 1).padStart(2, "0")}</span>
                <span className="t-heading-m">{k}</span>
                <span className="text-ink-muted">{v}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Points */}
      <section className="surface-paper section border-t border-paper-line">
        <div className="wrap grid gap-10">
          <Reveal className="grid gap-4">
            <p data-reveal-item className="t-meta text-brass">Points <span className="ph-tag ml-3 align-middle">Proposal</span></p>
            <h2 data-reveal-item className="t-display-m">What a seat is <em className="font-normal italic">worth.</em></h2>
          </Reveal>
          <div className="overflow-x-auto rounded-3xl border border-paper-line bg-paper-0">
            <table className="w-full min-w-[560px] text-left text-[0.9375rem]">
              <thead className="border-b border-paper-line"><tr className="t-meta text-ink-muted"><th className="px-5 py-3 font-medium">Event</th><th className="px-5 py-3 font-medium">Points</th><th className="px-5 py-3 font-medium">State</th></tr></thead>
              <tbody>
                {POINTS.map(([a, b, c]) => (
                  <tr key={a} className="border-b border-paper-line last:border-b-0"><td className="px-5 py-3.5 font-semibold">{a}</td><td className="px-5 py-3.5 tnum">{b}</td><td className="px-5 py-3.5 text-ink-muted">{c}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="flex items-center gap-2 text-[0.8125rem] text-ink-muted"><Icon name="check" size={14} className="text-brass" /> These are the proposed values and may be tuned before the first season closes.</p>
        </div>
      </section>

      {/* Apply */}
      <section id="apply" className="surface-paper bg-paper-100/50 section border-y border-paper-line" aria-labelledby="apply-h">
        <div className="wrap grid items-start gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-24">
          <Reveal className="grid content-start gap-5">
            <p data-reveal-item className="t-meta text-crimson">Apply</p>
            <h2 data-reveal-item id="apply-h" className="t-display-m text-ink">Tell us a little <em className="font-normal italic text-crimson">about you.</em></h2>
            <p data-reveal-item className="measure text-ink-muted">We read every application. If it&rsquo;s a yes, the team sends you a temporary password and you walk the trail.</p>
          </Reveal>
          <div className="rounded-3xl border border-paper-line bg-paper-0 p-6 shadow-xs sm:p-10"><ScoutApply /></div>
        </div>
      </section>

      <section className="surface-paper section">
        <div className="wrap grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
          <h2 className="t-display-m">Questions, <em className="font-normal italic">answered.</em></h2>
          <Faq items={FAQ} />
        </div>
      </section>
    </>
  );
}
