import Link from "next/link";
import { PageHero } from "@/components/layout/PageHero";
import { COMPANY, POLICY_DATE } from "@/lib/policy";

const anchor = (h: string) => h.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** Who to write to. Lines appear as the company's details are filled in. */
export function CompanyDetails() {
  const rows: [string, string | null][] = [
    ["Business", COMPANY.legalName ?? "One X Destiny, Bengaluru, Karnataka, India"],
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
                <dd className="break-words">{v}</dd>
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

export function LegalPage({
  title,
  slug,
  label,
  intro,
  sections,
}: {
  title: string;
  slug: string;
  label: string;
  intro: string;
  sections: { h: string; p: React.ReactNode }[];
}) {
  return (
    <>
      <PageHero crumbs={[{ name: title, href: slug }]} label={label} title={title} intro={intro} />
      <section className="surface-paper section">
        <div className="wrap grid grid-cols-[minmax(0,1fr)] gap-12 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-20">
          <nav aria-label="On this page" className="lg:sticky lg:top-28 lg:self-start">
            <p className="t-body-sm text-ink-muted">In force from {POLICY_DATE}</p>
            <ul className="mt-3 grid gap-1 text-[0.875rem]">
              {sections.map((s) => (
                <li key={s.h}>
                  <a href={`#${anchor(s.h)}`} className="inline-block py-1 text-ink-soft underline-offset-4 hover:underline">
                    {s.h}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <div className="prose-onex no-dropcap min-w-0 max-w-[720px]">
            {sections.map((s) => (
              <section key={s.h} id={anchor(s.h)} className="scroll-mt-28">
                <h2>{s.h}</h2>
                <div className="mt-3 grid gap-3 text-ink-muted">{s.p}</div>
              </section>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
