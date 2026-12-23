import { HouseIcon } from "@/components/ui/house-icons/HouseIcon";
import { CLUB_TIERS } from "@/data/club";

/** What changes with each trip: before the first, after one, after three. */
export function ClubTiers() {
  return (
    <section className="bg-paper-0" aria-labelledby="tiers-h">
      <div className="oxd-hill bg-rose-soft">
        <div className="wrap grid gap-10 px-5 py-20 md:px-8 lg:gap-16 lg:py-32 xl:px-14">
          <h2 id="tiers-h" className="h-section text-ink">It grows as you travel</h2>
          <ol className="grid gap-12 lg:grid-cols-3 lg:gap-14">
            {CLUB_TIERS.map((t) => (
              <li key={t.id} className="grid content-start gap-4">
                <div>
                  <p className="text-base font-medium text-ink-soft">{t.qualification}</p>
                  <h3 className="mt-0.5 text-[1.75rem] font-bold leading-tight tracking-[-0.03em] text-ink">{t.name}</h3>
                </div>
                <ul className="grid gap-2.5">
                  {t.features.map((f) => (
                    <li key={f} className="flex items-start gap-3 text-base leading-snug text-ink">
                      <HouseIcon name="check" size={20} className="mt-px flex-none text-crimson" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
          <div>
            <a href="#join" className="inline-flex min-h-12 items-center rounded-full bg-crimson px-6 text-base font-semibold text-white transition-colors hover:bg-crimson-deep">
              Ask for an invitation
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
