import Link from "next/link";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { COMPANY, POLICY_DATE } from "@/lib/policy";

const anchor = (h: string) => h.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** Who to write to. Lines appear as the company's details are filled in. */
export function CompanyDetails() {
  const rows: [string, string | null][] = [
    ["Business", COMPANY.legalName ?? "One X Destiny"],
    ["Address", COMPANY.address],
    ["GSTIN", COMPANY.gstin],
    ["Email", COMPANY.email],
    ["Phone", COMPANY.phone],
    ["Grievance officer", COMPANY.grievanceOfficer],
  ];
  return (
    <div className="grid gap-3">
      <dl className="grid gap-1.5">
        {rows.map(
          ([k, v]) =>
            v && (
              <div key={k} className="grid grid-cols-[9rem_minmax(0,1fr)] gap-3">
                <dt className="font-semibold text-ink">{k}</dt>
                <dd className="break-words">
                  {k === "Phone" ? (
                    <a href={`tel:${v.replace(/[^\d+]/g, "")}`} className="tnum">
                      {v}
                    </a>
                  ) : (
                    v
                  )}
                </dd>
              </div>
            )
        )}
      </dl>
      <p>
        To raise a complaint, <Link href="/support/">send us a message</Link>
        {COMPANY.email ? ` or write to ${COMPANY.email}` : ""}. We acknowledge it within 48 hours and resolve it within one month.
      </p>
    </div>
  );
}

/**
 * Policy pages: a short header, the answer most people came for (when the page
 * has one), then plain sections in one reading column. No contents list: the
 * sections are short, and the summary carries what's usually looked up.
 */
export function LegalPage({
  title,
  slug,
  intro,
  summary,
  sections,
}: {
  title: string;
  slug: string;
  /** Kept for callers; the short header has no label line. */
  label?: string;
  intro: string;
  summary?: React.ReactNode;
  sections: { h: string; p: React.ReactNode }[];
}) {
  return (
    <div className="surface-paper">
      <div className="wrap">
      <div className="mx-auto max-w-[720px] pb-20 pt-8 lg:pb-28 lg:pt-14">
        <header className="grid gap-4 border-b border-paper-line pb-8 lg:pb-10">
          <Breadcrumbs items={[{ name: title, href: slug }]} tone="paper" />
          <h1 className="t-display-m text-ink">{title}</h1>
          <p className="t-body-l text-ink-soft">{intro}</p>
          <p className="t-body-sm text-ink-muted">In force from {POLICY_DATE}</p>
        </header>
        {summary ? <div className="pt-8 lg:pt-10">{summary}</div> : null}
        <div className="prose-onex no-dropcap min-w-0">
          {sections.map((s) => (
            <section key={s.h} id={anchor(s.h)} className="scroll-mt-28">
              <h2>{s.h}</h2>
              <div className="mt-3 grid gap-3 text-ink-muted">{s.p}</div>
            </section>
          ))}
        </div>
      </div>
      </div>
    </div>
  );
}
