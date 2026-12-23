/**
 * What a trip's country asks of an Indian passport, in plain words, with the date
 * it was last checked and the official sites. Rules change, so it never reads as
 * a promise. Server-safe: no state.
 */
import { CHECKED_ON, visaDoneBy, type VisaRule } from "@/lib/visas/rules";
import { indiaDay } from "@/lib/attribution";

const shown = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

const ROUTE_LINE = {
  NONE: "No visa to arrange",
  TEAM: "We arrange your visa",
  GUEST: "You apply, we check",
} as const;

export function VisaRuleCard({ rule, tripStart, allSent = false, closed = false }: { rule: VisaRule; tripStart: string; allSent?: boolean; closed?: boolean }) {
  const by = visaDoneBy(rule, tripStart);
  const late = by < indiaDay();
  const when = closed && !allSent && rule.route !== "NONE"
    ? "Ask us for a fresh link to send the rest."
    : allSent && rule.route !== "NONE"
    ? rule.route === "TEAM"
      ? "Everything's in. We'll put the visa here as soon as it's approved."
      : "Everything's in. We'll check each visa and tell you if anything needs fixing."
    : rule.route === "NONE"
      ? `Arrival card: in the ${rule.doneDaysBefore} days before you land.`
      : late
        ? rule.route === "TEAM"
          ? "Your trip is close, so please send these today."
          : "Your trip is close, so please apply today."
        : `Have it done by ${shown(by)}.`;
  return (
    <section aria-labelledby="visa-rule-title" className="grid gap-4 rounded-3xl border border-paper-line bg-paper-0 p-5 sm:grid-cols-[auto_1fr] sm:gap-5 sm:p-6">
      <VisaStamp code={rule.code} route={rule.route} />
      <div className="grid min-w-0 gap-3">
        <div>
          <p className="t-meta text-ink-muted">{ROUTE_LINE[rule.route]}</p>
          <h2 id="visa-rule-title" className="mt-1 text-lg font-semibold text-ink">
            Visa for {rule.country}
          </h2>
          <p className="mt-1 text-ink-soft">{rule.summary}</p>
        </div>
        <ol className="grid gap-2 text-sm text-ink-soft">
          {rule.steps.map((s, i) => (
            <li key={i} className="flex gap-3">
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-paper-100 text-xs font-semibold text-ink tnum">{i + 1}</span>
              <span className="pt-0.5">{s}</span>
            </li>
          ))}
        </ol>
        <p className={`text-sm font-semibold ${late && !allSent && rule.route !== "NONE" ? "text-crimson-deep" : "text-ink"}`}>{when}</p>
        <div className="grid gap-1 border-t border-paper-line pt-3 text-sm text-ink-muted">
          <p>
            Official {rule.official.length > 1 ? "sites" : "site"}:{" "}
            {rule.official.map((o, i) => (
              <span key={o.url}>
                {i > 0 ? ", " : ""}
                <a href={o.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-ink underline underline-offset-4">
                  {o.label}
                </a>
              </span>
            ))}
          </p>
          <p>Checked by us on {shown(CHECKED_ON)}. Rules can change; we&rsquo;ll tell you if they do before your trip.</p>
        </div>
      </div>
    </section>
  );
}

/** A drawn entry stamp: solid for a visa we arrange, dashed for one you apply for, open for none. */
export function VisaStamp({ code, route, size = 76 }: { code: string; route: VisaRule["route"]; size?: number }) {
  const dashed = route === "GUEST";
  return (
    <svg viewBox="0 0 76 76" width={size} height={size} className="shrink-0 -rotate-6" aria-hidden="true" focusable="false">
      <circle cx="38" cy="38" r="34" fill="none" className={route === "NONE" ? "stroke-ok-paper" : "stroke-crimson"} strokeWidth="2.5" strokeDasharray={dashed ? "5 4" : undefined} />
      <circle cx="38" cy="38" r="27" fill="none" className={route === "NONE" ? "stroke-ok-paper" : "stroke-crimson"} strokeWidth="1.2" opacity="0.6" />
      {/* plane */}
      <path
        d="M24 41.5l9.5-2.8 6-9.2c.6-.9 2-.7 2.2.4l-1.3 7.2 7.3-2.1c.9-.3 1.8.6 1.4 1.5l-.5 1.1c-.3.6-.9 1-1.6 1.1l-19.6 4.6c-1.3.3-2.6-.3-3.2-1.5Z"
        className={route === "NONE" ? "fill-ok-paper" : "fill-crimson"}
      />
      <text x="38" y="58" textAnchor="middle" fontSize="9.5" fontWeight="700" letterSpacing="1.5" className={route === "NONE" ? "fill-ok-paper" : "fill-crimson"}>
        {code}
      </text>
    </svg>
  );
}
