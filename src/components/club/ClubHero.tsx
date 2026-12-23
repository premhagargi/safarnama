import { BrandIcon, Logo } from "@/components/brand/Logo";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";

/** The members' card, as an object: brand, name, number. */
function MemberCard() {
  return (
    <div aria-hidden className="relative mx-auto aspect-[1.58/1] w-full max-w-[420px] -rotate-3 rounded-[26px] bg-night-900 p-6 text-ivory shadow-[0_28px_50px_-18px_rgb(28_27_33/0.55)] lg:max-w-[480px] lg:p-8">
      <div className="flex h-full flex-col justify-between">
        <div className="flex items-start justify-between">
          <Logo tone="night" size="sm" asLink={false} />
          <BrandIcon tone="night" size={30} />
        </div>
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-xl font-semibold leading-tight tracking-[-0.02em] lg:text-2xl">Your name</p>
            <p className="tnum mt-1 text-base text-ivory/80">OXD-000000</p>
          </div>
          <p className="text-base text-ivory/80">Member</p>
        </div>
      </div>
    </div>
  );
}

export function ClubHero() {
  return (
    <section className="bg-paper-0">
      <div className="oxd-hero bg-honey-soft">
        <div className="wrap grid items-center gap-10 px-5 pb-20 pt-3 md:px-8 lg:grid-cols-[1.15fr_0.85fr] lg:gap-20 lg:pb-32 lg:pt-8 xl:px-14">
          <div>
            <Breadcrumbs tone="paper" items={[{ name: "The Club", href: "/club/" }]} />
            <h1 className="mt-3 max-w-[14ch] text-[clamp(2rem,8.6vw,2.625rem)] font-bold leading-[1.06] tracking-[-0.034em] text-ink lg:mt-6 lg:text-[clamp(2.75rem,4.1vw,3.75rem)] lg:leading-[1.02]">
              One trip, and you&rsquo;re a member.
            </h1>
            <p className="mt-3 max-w-[46ch] text-base leading-relaxed text-ink-soft lg:mt-5 lg:text-lg">
              Early dates, ₹5,000 off every trip after your first, and a direct line to the person who planned it. There is no fee.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3 lg:mt-8">
              <a href="#join" className="inline-flex min-h-12 items-center rounded-full bg-crimson px-6 text-base font-semibold text-white transition-colors hover:bg-crimson-deep lg:min-h-14 lg:px-8">
                Ask for an invitation
              </a>
              <a href="#status" className="inline-flex min-h-12 items-center text-base font-semibold text-ink underline decoration-ink/30 underline-offset-[6px] transition-colors hover:decoration-ink">
                Check my membership
              </a>
            </div>
          </div>
          <MemberCard />
        </div>
      </div>
    </section>
  );
}
