import { PageHero } from "@/components/layout/PageHero";

/**
 * Policy pages. These are STRUCTURED DRAFTS: headings follow the plan's
 * legal pack (§11) and say what each section will cover. No terms are
 * invented — the CA/lawyer-approved text replaces each section before the
 * first sale.
 */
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
          <aside className="lg:sticky lg:top-28 lg:self-start">
            <div className="grid gap-3 border border-dashed border-warn-paper/60 bg-paper-0 p-5">
              <p className="t-meta text-warn-paper">Draft — not in force</p>
              <p className="text-[0.875rem] text-ink-muted">
                This page shows the structure of the final policy. The approved text is published before booking opens.
              </p>
            </div>
          </aside>
          <div className="prose-onex no-dropcap min-w-0 max-w-[720px]">
            {sections.map((s) => (
              <section key={s.h}>
                <h2>{s.h}</h2>
                <div className="mt-3 text-ink-muted">{s.p}</div>
              </section>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
