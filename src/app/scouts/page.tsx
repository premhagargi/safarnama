import { PageHero } from "@/components/layout/PageHero";
import { PlaceholderForm } from "@/components/forms/PlaceholderForm";
import { SectionHead, Meridian, Placeholder } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/Icon";
import { ORIGINS } from "@/data/origins";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "ONEX Scouts — a travel internship for students",
  description:
    "Become an ONEX Scout: share trips you believe in with a personal link and QR code, earn points only for real travelled seats, and earn trips and a verifiable certificate — never cash.",
  path: "/scouts/",
});

const RULES = [
  { k: "Fair credit", v: "Each booking credits one Scout, by a fixed order: a code typed at checkout, then your link, then who brought the lead. Never your own booking." },
  { k: "Real results only", v: "Points come from paid seats, and more when travellers complete the trip. Clicks, leads and messages score nothing. Refunds take points back." },
  { k: "A board that motivates", v: "You see the top 10, your own row, and the gap to the person above you. Nobody sees anyone else’s rewards." },
  { k: "Travel, not cash", v: "Enough travelled seats earn a free trip — a Scout Pass. Each season ends with a certificate anyone can verify." },
  { k: "Privacy", v: "You see masked details of people you brought — first name, last two digits, city, stage. You can’t export them." },
  { k: "No money through you", v: "Every booking is paid on the ONEX website. You never collect payment from anyone." },
];

const POINTS = [
  ["Paid seat on a Tour", "10 per seat", "Provisional at payment"],
  ["Paid seat on a Vacation", "15 per seat", "Provisional at payment"],
  ["Traveller completes the trip", "+10 per traveller", "Seat points become final"],
  ["Booking cancelled or refunded", "All points reversed", "—"],
  ["Scout Pass", "At 20 travelled seats in a season", "Issued by the team"],
];

const BOARD = [
  ["01", "Scout A.", 214],
  ["02", "Scout R.", 188],
  ["03", "Scout M.", 161],
  ["…", "", 0],
  ["06", "Scout K.", 114],
  ["07", "You", 96],
];

export default function ScoutsPage() {
  return (
    <>
      <PageHero
        crumbs={[{ name: "Scouts", href: "/scouts/" }]}
        label="ONEX Scouts · For college students"
        title={
          <>
            Share trips you believe in. <em className="font-normal italic text-champagne">Earn trips of your own.</em>
          </>
        }
        intro="Scouts are college interns who help people find the right trip. You get a personal link and QR code; when someone you sent books and travels, you earn points toward free trips and a certificate."
        aside={
          <div className="grid gap-3 border border-night-line bg-night-800 p-6">
            <p className="t-meta text-ivory-muted">Your link</p>
            <p className="font-[family-name:var(--font-mono)] text-[1rem] text-ivory sm:text-[1.125rem]">
              onexdestiny.com/r/<span className="text-champagne">SC-014</span>
            </p>
            <p className="text-[0.875rem] text-ivory-muted">Remembered for 30 days on the visitor’s device. One Scout credited per booking.</p>
          </div>
        }
      />

      {/* How it works */}
      <section className="surface-paper section">
        <div className="wrap grid gap-12">
          <SectionHead label="How it works" title={<>Four steps, <em className="font-normal italic">all automatic.</em></>} />
          <ol className="grid gap-px border border-paper-line bg-paper-line md:grid-cols-4">
            {[
              ["Share", "Send your link or show your QR code — for ONEX in general or for one trip."],
              ["They look", "If they save their details, they’re your lead for 30 days, on any device."],
              ["They book", "On the ONEX site. You’re credited automatically when their payment is verified."],
              ["They travel", "When they complete the trip, your points become final."],
            ].map(([k, v], i) => (
              <li key={k} className="grid content-start gap-3 bg-paper-0 p-6">
                <span className="font-[family-name:var(--font-mono)] text-[1.75rem] leading-none text-brass">{String(i + 1).padStart(2, "0")}</span>
                <h3 className="t-heading-m">{k}</h3>
                <p className="text-[0.9375rem] text-ink-muted">{v}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Rules */}
      <section className="surface-night section">
        <div className="wrap grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
          <div className="grid content-start gap-6">
            <Meridian lead end>The rules</Meridian>
            <h2 className="t-display-m">
              Built so nobody <em className="font-normal italic text-champagne">has to be pushy.</em>
            </h2>
          </div>
          <ul className="grid border-t border-night-line">
            {RULES.map((r) => (
              <li key={r.k} className="grid gap-2 border-b border-night-line py-5 sm:grid-cols-[180px_1fr] sm:gap-8">
                <span className="t-label text-champagne">{r.k}</span>
                <span className="text-ivory-muted">{r.v}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Points + board */}
      <section className="surface-paper section">
        <div className="wrap grid gap-14 lg:grid-cols-2 lg:gap-20">
          <div className="grid content-start gap-8">
            <div className="flex flex-wrap items-center gap-3">
              <SectionHead label="Points" title={<>How points add up</>} />
            </div>
            <div className="overflow-x-auto border border-paper-line bg-paper-0">
              <table className="w-full min-w-[460px] text-left text-[0.9375rem]">
                <thead className="border-b border-paper-line">
                  <tr className="t-meta text-ink-muted">
                    <th scope="col" className="px-5 py-3 font-medium">Event</th>
                    <th scope="col" className="px-5 py-3 font-medium">Points</th>
                    <th scope="col" className="px-5 py-3 font-medium">State</th>
                  </tr>
                </thead>
                <tbody>
                  {POINTS.map(([a, b, c]) => (
                    <tr key={a} className="border-b border-paper-line last:border-b-0">
                      <td className="px-5 py-3.5">{a}</td>
                      <td className="tnum px-5 py-3.5 font-semibold">{b}</td>
                      <td className="px-5 py-3.5 text-ink-muted">{c}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="flex items-center gap-2 text-[0.8125rem] text-ink-muted">
              <Placeholder label="Proposal" /> Values are a starting proposal and will be tuned before the first season.
            </p>
          </div>

          <figure className="grid content-start gap-4">
            <figcaption className="flex items-center justify-between">
              <span className="t-meta text-brass">The board, as a Scout sees it</span>
              <Placeholder label="Example" />
            </figcaption>
            <div className="surface-night frame p-6">
              <p className="t-meta mb-4 text-ivory-muted">Season 01 · Top 10</p>
              <ol className="grid">
                {BOARD.map(([rank, name, pts]) =>
                  rank === "…" ? (
                    <li key="gap" aria-hidden className="py-1 text-center text-ivory-muted">
                      ⋮
                    </li>
                  ) : (
                    <li
                      key={String(rank)}
                      className={`grid grid-cols-[44px_1fr_auto] items-center gap-4 border-b border-night-line py-3 ${name === "You" ? "-mx-3 border border-champagne/50 bg-night-800 px-3" : ""}`}
                    >
                      <span className="tnum font-[family-name:var(--font-mono)] text-champagne">{rank}</span>
                      <span className={name === "You" ? "font-semibold" : ""}>{name}</span>
                      <span className="tnum font-[family-name:var(--font-mono)]">{pts}</span>
                    </li>
                  )
                )}
              </ol>
              <p className="mt-5 text-[0.9375rem] text-ivory">
                You’re <span className="text-champagne">07th</span>. 18 points to 06th.
              </p>
            </div>
          </figure>
        </div>
      </section>

      {/* Apply */}
      <section id="apply" className="surface-paper section border-t border-paper-line">
        <div className="wrap grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
          <div className="grid content-start gap-6">
            <SectionHead label="Apply" title={<>Become a Scout</>} intro="Applications are reviewed by the team. Approved Scouts sign in with their phone and get their link straight away." />
            <p className="flex items-center gap-2 text-[0.875rem] text-ink-muted">
              <Icon name="card" size={16} className="text-brass" /> Certificates can be checked by anyone at onexdestiny.com/verify.
            </p>
          </div>
          <div className="border border-paper-line bg-paper-0 p-6 sm:p-10">
            <PlaceholderForm
              id="scout-apply"
              submitLabel="Apply to be a Scout"
              note="Applications open at launch. Nothing you type here is sent or saved."
              fields={[
                { kind: "text", name: "name", label: "Your name", autoComplete: "name", half: true },
                { kind: "tel", name: "phone", label: "Phone number", autoComplete: "tel", half: true },
                { kind: "text", name: "college", label: "College", half: true },
                { kind: "select", name: "year", label: "Year", options: ["1st year", "2nd year", "3rd year", "4th year", "Postgraduate"], half: true },
                { kind: "select", name: "city", label: "City", options: ORIGINS.map((o) => o.name).concat("Other") },
                { kind: "text", name: "instagram", label: "Instagram handle (optional)" },
                { kind: "textarea", name: "why", label: "Why would you be good at this?" },
                { kind: "check", name: "terms", label: "I’ve read how points, rewards and privacy work above." },
              ]}
            />
          </div>
        </div>
      </section>
    </>
  );
}
