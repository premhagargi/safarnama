import type { Metadata } from "next";
import Link from "next/link";
import { MerchCard } from "@/components/merch/MerchCard";
import { MERCH, MERCH_CATEGORIES } from "@/data/merch";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Shop",
  description: "Travel clothing, bags and everyday pieces from One X Destiny. A preview of the first collection.",
  path: "/merch/",
});

export default async function Page({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  const { c: wanted } = await searchParams;
  const active = MERCH_CATEGORIES.find((c) => c.toLowerCase() === wanted);
  const items = active ? MERCH.filter((m) => m.category === active) : MERCH;
  const tabs = [
    { label: "All", href: "/merch/", on: !active },
    ...MERCH_CATEGORIES.map((c) => ({ label: c, href: `/merch/?c=${c.toLowerCase()}`, on: active === c })),
  ];

  return (
    <div className="surface-paper pt-28 pb-20 sm:pt-32">
      <div className="wrap grid gap-10">
        <header className="grid gap-3 text-center">
          <p className="t-meta text-crimson">Collection 01 · Preview</p>
          <h1 className="t-display-m text-ink">
            Made for <em className="italic text-crimson">the road.</em>
          </h1>
          <p className="mx-auto max-w-md text-sm leading-relaxed text-ink-muted">
            A few well-made things to carry, wear and keep. The shop opens soon.
          </p>
        </header>

        <nav aria-label="Categories" className="flex flex-wrap justify-center gap-x-8 gap-y-2 border-y border-paper-line py-3">
          {tabs.map((t) => (
            <Link
              key={t.label}
              href={t.href}
              scroll={false}
              aria-current={t.on ? "page" : undefined}
              className={`border-b-2 py-1 text-xs font-semibold uppercase tracking-[0.12em] transition-colors ${
                t.on ? "border-crimson text-crimson" : "border-transparent text-ink-muted hover:text-ink"
              }`}
            >
              {t.label}
            </Link>
          ))}
        </nav>

        <ul className="grid grid-cols-2 gap-x-3 gap-y-10 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-5">
          {items.map((item, i) => (
            <li key={item.slug}>
              <MerchCard item={item} priority={i < 4} />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
