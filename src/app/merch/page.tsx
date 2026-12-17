import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Fragment } from "react";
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
        <header className="grid items-center gap-8 overflow-hidden rounded-[2rem] bg-paper-100 p-6 sm:p-10 lg:grid-cols-[1fr_1.1fr]">
          <div className="grid gap-4">
            <p className="t-meta text-crimson">Collection 01 · Preview</p>
            <h1 className="t-display-m text-ink">
              Made for <em className="italic text-crimson">the road.</em>
            </h1>
            <p className="max-w-md text-sm leading-relaxed text-ink-muted">
              A few well-made things to carry, wear and keep. The shop opens soon.
            </p>
          </div>
          <div aria-hidden="true" className="grid grid-cols-3 items-center gap-3">
            {["bomber", "leather-pack", "bottle"].map((name, i) => (
              <div key={name} className={`relative aspect-[3/4] overflow-hidden rounded-3xl ${i === 1 ? "lg:-translate-y-3" : "lg:translate-y-3"}`}>
                <Image src={`/media/merch/${name}.jpg`} alt="" fill priority sizes="(min-width: 1024px) 17vw, 30vw" className="object-cover" />
              </div>
            ))}
          </div>
        </header>

        <nav aria-label="Categories" className="flex flex-wrap justify-center gap-2">
          {tabs.map((t) => (
            <Link
              key={t.label}
              href={t.href}
              scroll={false}
              aria-current={t.on ? "page" : undefined}
              className={`rounded-full px-5 py-2.5 text-sm font-semibold transition-colors ${
                t.on ? "bg-crimson text-ivory" : "bg-paper-100 text-ink hover:bg-paper-line"
              }`}
            >
              {t.label}
            </Link>
          ))}
        </nav>

        <div className="columns-2 gap-3 md:columns-3 lg:columns-4 lg:gap-5">
          {items.map((item, i) => (
            <Fragment key={item.slug}>
              {!active && i === 5 && (
                <p className="mb-5 grid aspect-[4/5] break-inside-avoid content-end rounded-3xl bg-crimson p-5 text-2xl font-semibold leading-tight text-ivory sm:p-7 sm:text-3xl lg:mb-7">
                  Pack light. Come back with more.
                </p>
              )}
              <MerchCard item={item} shape={i} priority={i < 4} />
            </Fragment>
          ))}
        </div>
      </div>
    </div>
  );
}
