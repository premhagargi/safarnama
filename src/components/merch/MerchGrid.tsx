"use client";

import { useSearchParams } from "next/navigation";
import { Fragment } from "react";
import { MerchCard } from "@/components/merch/MerchCard";
import { MERCH, MERCH_CATEGORIES } from "@/data/merch";

/**
 * Category tabs and the board. Filtering happens in the browser: the address is
 * updated with the History API, so a click never waits on the server.
 */
export function MerchGrid({ wanted }: { wanted?: string | null }) {
  const active = MERCH_CATEGORIES.find((c) => c.toLowerCase() === wanted);
  const items = active ? MERCH.filter((m) => m.category === active) : MERCH;
  const tabs = [
    { label: "All", url: "/merch/", on: !active },
    ...MERCH_CATEGORIES.map((c) => ({ label: c, url: `/merch/?c=${c.toLowerCase()}`, on: active === c })),
  ];

  return (
    <>
      <div role="group" aria-label="Categories" className="flex flex-wrap justify-center gap-2">
        {tabs.map((t) => (
          <button
            key={t.label}
            type="button"
            aria-pressed={t.on}
            onClick={() => window.history.replaceState(null, "", t.url)}
            className={`cursor-pointer rounded-full px-5 py-2.5 text-sm font-semibold transition-colors ${
              t.on ? "bg-crimson text-ivory" : "bg-paper-100 text-ink hover:bg-paper-line"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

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
    </>
  );
}

export function MerchGridFromUrl() {
  return <MerchGrid wanted={useSearchParams().get("c")} />;
}
