import type { Metadata } from "next";
import Image from "next/image";
import { Suspense } from "react";
import { MerchGrid, MerchGridFromUrl } from "@/components/merch/MerchGrid";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Shop",
  description: "Travel clothing, bags and everyday pieces from One X Destiny. A preview of the first collection.",
  path: "/merch/",
});

export default function Page() {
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

        <Suspense fallback={<MerchGrid />}>
          <MerchGridFromUrl />
        </Suspense>
      </div>
    </div>
  );
}
