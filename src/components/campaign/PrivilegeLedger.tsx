import { CAMPAIGN_CONFIG } from "@/lib/campaign";
import { QrInvitation } from "./QrInvitation";
import { Meridian } from "@/components/ui/primitives";

/**
 * Priority Privileges & Access Suite
 *
 * Prominently presents the third mandatory statement:
 * "Stay updated and join our priority list to claim exclusive early-bird access."
 * Paired with the dedicated luxury QR invitation frame and private club privileges.
 */
export function PrivilegeLedger() {
  const privileges = [
    {
      num: "01",
      title: "48-Hour Head Start",
      desc: "Private reservation window opened to the priority cohort before dates are released to the public.",
    },
    {
      num: "02",
      title: "Founding Serial Card",
      desc: "Every inaugural traveller receives a numbered physical Destination Card minted in heavy brass.",
    },
    {
      num: "03",
      title: "Personal Host Briefing",
      desc: "Direct communication with your on-ground Host for transit orchestration and culinary preparations.",
    },
    {
      num: "04",
      title: "Strict Twelve-Guest Cap",
      desc: "Small private cohorts guaranteeing unhurried stillness, private tables, and genuine conversation.",
    },
  ];

  return (
    <section
      className="surface-night relative isolate overflow-hidden border-t border-night-line py-20 lg:py-32"
      aria-labelledby="priority-heading"
    >
      {/* Subtle radial atmosphere */}
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-32 left-1/2 -translate-x-1/2 h-[500px] w-[800px] rounded-full bg-[radial-gradient(ellipse_at_center,rgb(199_168_107/0.08),transparent_70%)] blur-2xl"
      />

      <div className="wrap">
        {/* Section Intro */}
        <div className="mx-auto max-w-3xl text-center">
          <Meridian className="justify-center">
            {CAMPAIGN_CONFIG.cohortTag}
          </Meridian>

          {/* Third Required Statement prominently styled */}
          <h2
            id="priority-heading"
            className="t-display-m mt-5 font-[family-name:var(--font-display)] text-ivory"
          >
            Stay updated and join our priority list to claim{" "}
            <em className="font-normal italic text-champagne">exclusive early-bird access.</em>
          </h2>

          <p className="measure mx-auto mt-4 text-[1rem] leading-relaxed text-ivory-muted">
            {CAMPAIGN_CONFIG.mantra}
          </p>
        </div>

        {/* Two-column layout: Privileges Ledger on Left, QR Invitation Frame on Right */}
        <div className="mt-16 grid items-center gap-12 lg:grid-cols-12 lg:gap-16">
          {/* Left Column: Privileges */}
          <div className="lg:col-span-7">
            <div className="border-t border-night-line">
              {privileges.map((p) => (
                <div
                  key={p.num}
                  className="group grid grid-cols-[auto_1fr] items-start gap-6 border-b border-night-line py-7 transition-colors hover:border-champagne/40"
                >
                  <span className="font-[family-name:var(--font-mono)] text-[1.125rem] font-medium text-champagne">
                    {p.num}
                  </span>
                  <div>
                    <h3 className="font-[family-name:var(--font-display)] text-[1.4rem] font-semibold tracking-wide text-ivory group-hover:text-champagne transition-colors">
                      {p.title}
                    </h3>
                    <p className="mt-2 text-[0.9375rem] leading-relaxed text-ivory-muted">
                      {p.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-8 flex flex-col gap-4 rounded-sm border border-champagne/20 bg-night-800/60 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <span className="t-meta !text-[0.625rem] !tracking-[0.16em] text-champagne">
                  INAUGURAL REGISTRATION
                </span>
                <p className="mt-0.5 text-[0.875rem] text-ivory">
                  No fee to join the priority list. Registrations confirmed by timestamp.
                </p>
              </div>
              <span className="t-meta whitespace-nowrap !text-[0.6875rem] text-ivory-muted">
                COHORT 01 · 2026
              </span>
            </div>
          </div>

          {/* Right Column: Dedicated QR Invitation Component */}
          <div className="flex justify-center lg:col-span-5">
            <QrInvitation variant="standalone" />
          </div>
        </div>
      </div>
    </section>
  );
}
