import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MerchCard } from "@/components/merch/MerchCard";
import { MERCH, merchPath } from "@/data/merch";
import { rupees } from "@/lib/format";
import { pageMetadata } from "@/lib/seo";

export const dynamicParams = false;

export function generateStaticParams() {
  return MERCH.map((m) => ({ slug: m.slug }));
}

const find = (slug: string) => MERCH.find((m) => m.slug === slug);

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const item = find((await params).slug);
  if (!item) return {};
  return pageMetadata({ title: item.name, description: item.blurb, path: merchPath(item) });
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const item = find((await params).slug);
  if (!item) notFound();
  const related = [
    ...MERCH.filter((m) => m.category === item.category && m.slug !== item.slug),
    ...MERCH.filter((m) => m.category !== item.category),
  ].slice(0, 4);

  return (
    <div className="surface-paper pt-24 pb-20 sm:pt-28">
      <div className="wrap grid gap-8">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
          <Link href="/merch/" className="hover:text-crimson">Shop</Link>
          <span aria-hidden="true">/</span>
          <Link href={`/merch/?c=${item.category.toLowerCase()}`} className="hover:text-crimson">{item.category}</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page" className="text-ink">{item.name}</span>
        </nav>

        <div className="grid gap-8 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:gap-16">
          <div className="grid content-start gap-3">
            {item.images.map((src, i) => (
              <div key={src} className="relative aspect-[3/4] overflow-hidden bg-paper-100">
                <Image src={src} alt={`${item.name}, view ${i + 1}`} fill priority={i === 0} sizes="(min-width: 1024px) 55vw, 100vw" className="object-cover" />
              </div>
            ))}
          </div>

          <div className="grid content-start gap-7 lg:sticky lg:top-28 lg:self-start">
            <div className="grid gap-2">
              <h1 className="text-2xl font-semibold uppercase tracking-[0.06em] text-ink sm:text-3xl">{item.name}</h1>
              <p className="font-price text-xl text-ink">{rupees(item.price)}</p>
              <p className="text-xs text-ink-muted">Inclusive of all taxes</p>
            </div>
            <p className="max-w-md text-sm leading-relaxed text-ink-soft">{item.blurb}</p>
            <p className="text-sm text-ink">
              <span className="text-ink-muted">Colour:</span> {item.colour}
            </p>

            <fieldset className="grid gap-3">
              <legend className="mb-3 text-xs font-semibold uppercase tracking-[0.12em] text-ink">Size</legend>
              <div className="flex flex-wrap gap-2">
                {item.sizes.map((size, i) => (
                  <label key={`${item.slug}-${size}`} className="cursor-pointer">
                    <input type="radio" name={`size-${item.slug}`} defaultChecked={i === Math.floor(item.sizes.length / 2)} className="peer sr-only" />
                    <span className="grid h-11 min-w-12 place-items-center border border-paper-line px-4 text-xs font-semibold text-ink transition-colors hover:border-ink/40 peer-checked:border-crimson peer-checked:bg-crimson/5 peer-checked:text-crimson peer-focus-visible:outline-2 peer-focus-visible:outline-crimson">
                      {size}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            <button type="button" disabled className="btn btn-crimson w-full py-3.5 text-center disabled:cursor-not-allowed disabled:opacity-60">
              Coming soon
            </button>

            <ul className="grid gap-2 border-t border-paper-line pt-5 text-sm text-ink-muted">
              {item.details.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
          </div>
        </div>

        <section aria-labelledby="related-h" className="grid gap-6 border-t border-paper-line pt-10">
          <div className="flex items-end justify-between gap-4">
            <h2 id="related-h" className="text-sm font-semibold uppercase tracking-[0.12em] text-ink">You may also like</h2>
            <Link href="/merch/" className="link-arrow text-crimson">View all</Link>
          </div>
          <ul className="grid grid-cols-2 gap-x-3 gap-y-8 lg:grid-cols-4 lg:gap-x-5">
            {related.map((m) => (
              <li key={m.slug}>
                <MerchCard item={m} />
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
