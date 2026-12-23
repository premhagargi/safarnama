import { CLUB_PERKS } from "@/data/club";

export function ClubPerks() {
  return (
    <section className="bg-paper-0 py-16 lg:py-28" aria-labelledby="perks-h">
      <div className="wrap grid gap-6 px-5 md:px-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-24 xl:px-14">
        <h2 id="perks-h" className="h-section text-ink">What members get</h2>
        <dl className="grid">
          {CLUB_PERKS.map((p) => (
            <div key={p.id} className="grid gap-1 border-b border-paper-line/70 py-5 first:pt-0 last:border-b-0 sm:grid-cols-[15rem_1fr] sm:gap-6 lg:first:pt-2">
              <dt className="text-lg font-semibold leading-snug tracking-[-0.015em] text-ink">{p.title}</dt>
              <dd className="max-w-[52ch] text-[1.0625rem] leading-normal text-ink-soft">{p.summary}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
