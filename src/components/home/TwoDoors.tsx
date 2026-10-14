import Link from "next/link";
import { Scene } from "@/components/art/Scene";
import { Icon } from "@/components/ui/Icon";
import { getDestination } from "@/data/destinations";
import { tripsByType } from "@/data/queries";
import { DoorNext } from "./OriginAware";

/**
 * Two doors, not a feature grid: the two things ONEX sells, side by side,
 * each with its definition from the stakeholder note and a live next date.
 */
export function TwoDoors() {
  const doors = [
    {
      type: "tour" as const,
      href: "/tours/",
      label: "Tours",
      count: tripsByType("tour").length,
      line: "Guided group trips on a fixed itinerary, with a Host from start to finish.",
      facts: "02–04 days · Overnight transit · Group of 12–30",
      dest: getDestination("hampi"),
    },
    {
      type: "vacation" as const,
      href: "/vacations/",
      label: "Vacations",
      count: tripsByType("vacation").length,
      line: "Longer holidays built around a remarkable stay, with a few guided mornings.",
      facts: "04–07 nights · Stay-led · Up to 16 guests",
      dest: getDestination("coorg"),
    },
  ];
  return (
    <section className="surface-night" aria-label="Tours and Vacations">
      <div className="grid md:grid-cols-2">
        {doors.map((d, i) => (
          <Link
            key={d.type}
            href={d.href}
            className={`zoom-on-hover group relative flex min-h-[78svh] flex-col justify-end overflow-hidden md:min-h-[640px] ${
              i === 0 ? "md:border-r md:border-night-line" : ""
            }`}
          >
            <Scene destination={d.dest} idSuffix={`door-${d.type}`} decorative className="absolute inset-x-0 top-0 h-[58%] md:h-[62%]" />
            <div className="absolute inset-0 bg-[linear-gradient(180deg,transparent_0%,transparent_44%,#0b0a08_60%)] md:bg-[linear-gradient(180deg,transparent_0%,transparent_48%,#0b0a08_64%)]" />
            <div className="relative z-10 grid gap-5 p-6 pb-10 sm:p-10 lg:p-14">
              <span className="t-meta text-champagne">
                {String(i + 1).padStart(2, "0")} / {String(d.count).padStart(2, "0")} trips
              </span>
              <h2 className="t-display-l">{d.label}</h2>
              <p className="t-body-l max-w-md text-ivory/85">{d.line}</p>
              <p className="t-meta text-ivory-muted">{d.facts}</p>
              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-ivory/20 pt-5 text-[0.9375rem] text-ivory">
                <DoorNext type={d.type} />
                <span className="link-arrow">
                  See {d.label} <Icon name="arrow" size={16} className="transition-transform group-hover:translate-x-1" />
                </span>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
