import Link from "next/link";
import { Icon } from "@/components/ui/Icon";

/** Scouts and Partners: two quiet doors for the people who help ONEX run. */
export function Community() {
  const items = [
    {
      href: "/scouts/",
      k: "For students",
      title: "Become a Scout",
      line: "Share trips you believe in with a personal link. Points come only from real, travelled seats — and they earn you trips, not cash.",
    },
    {
      href: "/partners/",
      k: "For businesses",
      title: "Partner with us",
      line: "Hotels, homestays, spas, kitchens, transport and guides: tell us about your business. Approved partners appear in our itineraries.",
    },
  ];
  return (
    <section className="surface-night border-y border-night-line" aria-label="Scouts and partners">
      <div className="grid md:grid-cols-2">
        {items.map((it, i) => (
          <Link
            key={it.href}
            href={it.href}
            className={`group grid gap-5 px-5 py-14 transition-colors hover:bg-night-800 sm:px-10 lg:px-14 lg:py-20 ${i === 0 ? "border-b border-night-line md:border-b-0 md:border-r" : ""}`}
          >
            <span className="t-meta text-champagne">{it.k}</span>
            <span className="t-heading-l">{it.title}</span>
            <span className="measure text-ivory-muted">{it.line}</span>
            <span className="link-arrow mt-2 self-start text-ivory">
              Learn more <Icon name="arrow" size={16} className="transition-transform group-hover:translate-x-1" />
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
