import Link from "next/link";
import { JsonLd } from "./JsonLd";
import { breadcrumbLd } from "@/lib/seo";

export type Crumb = { name: string; href: string };

/** Visible breadcrumb trail + matching BreadcrumbList structured data. */
export function Breadcrumbs({ items, tone = "night" }: { items: Crumb[]; tone?: "night" | "paper" }) {
  const all = [{ name: "Home", href: "/" }, ...items];
  return (
    <>
      <nav aria-label="Breadcrumb" className="text-[0.9375rem] font-medium">
        <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
          {all.map((c, i) => {
            const last = i === all.length - 1;
            return (
              <li key={c.href} className="flex items-center gap-2">
                {last ? (
                  <span aria-current="page" className={tone === "night" ? "text-ivory" : "text-ink"}>
                    {c.name}
                  </span>
                ) : (
                  <Link
                    href={c.href}
                    className={`inline-flex min-h-11 items-center ${tone === "night" ? "text-ivory-muted hover:text-ivory" : "text-ink-soft hover:text-ink"}`}
                  >
                    {c.name}
                  </Link>
                )}
                {!last ? <span aria-hidden className={tone === "night" ? "text-ivory-muted" : "text-ink-muted"}>/</span> : null}
              </li>
            );
          })}
        </ol>
      </nav>
      <JsonLd data={breadcrumbLd(all)} />
    </>
  );
}
