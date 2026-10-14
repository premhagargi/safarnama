import { PageHero } from "@/components/layout/PageHero";
import { PlaceholderForm } from "@/components/forms/PlaceholderForm";
import { SectionHead, Meridian } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/Icon";
import { ORIGINS } from "@/data/origins";
import { DESTINATIONS } from "@/data/destinations";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Partner with ONEX — stays, food and experiences",
  description:
    "Run a hotel, homestay, spa, restaurant, transport service or activity in Karnataka or nearby? Tell us about it. Approved partners appear in ONEX itineraries.",
  path: "/partners/",
});

const CATEGORIES = [
  ["Stays", "Boutique hotels, heritage houses, estate bungalows, lodges, homestays"],
  ["Food", "Restaurants, home kitchens, cafés and cooks with a story"],
  ["Wellness", "Spas and treatment houses"],
  ["Transport", "Coaches, tempo travellers and car services"],
  ["Activities", "Guides, naturalists, boats, walks and workshops"],
];

export default function PartnersPage() {
  return (
    <>
      <PageHero
        crumbs={[{ name: "Partners", href: "/partners/" }]}
        label="For businesses"
        title={
          <>
            Be part of <em className="font-normal italic text-champagne">the itinerary.</em>
          </>
        }
        intro="We build trips around places that are genuinely good at what they do. If that’s you, tell us about your business. We review every application, and approved partners are used in our Tours and Vacations."
      />

      <section className="surface-paper section">
        <div className="wrap grid gap-14 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
          <SectionHead label="Who we work with" title={<>Five kinds of partner</>} />
          <ul className="grid border-t border-paper-line">
            {CATEGORIES.map(([k, v], i) => (
              <li key={k} className="grid gap-1 border-b border-paper-line py-5 sm:grid-cols-[48px_160px_1fr] sm:items-baseline sm:gap-6">
                <span className="t-meta text-brass">{String(i + 1).padStart(2, "0")}</span>
                <span className="t-heading-m">{k}</span>
                <span className="text-ink-muted">{v}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="surface-night section">
        <div className="wrap grid gap-12">
          <div className="grid gap-6">
            <Meridian lead end>How it works</Meridian>
            <h2 className="t-display-m">
              Sign up, we review, <em className="font-normal italic text-champagne">we build you in.</em>
            </h2>
          </div>
          <ol className="grid gap-px border border-night-line bg-night-line md:grid-cols-4">
            {[
              ["Sign up", "A short form: who you are, what you do, where."],
              ["Review", "The team checks your business and may ask for more detail or a visit."],
              ["Approved", "You become an ONEX partner for stays, meals, transport or activities."],
              ["In the itinerary", "We attach you to the trips that fit — and photograph you properly."],
            ].map(([k, v], i) => (
              <li key={k} className="grid content-start gap-3 bg-night-900 p-6">
                <span className="font-[family-name:var(--font-mono)] text-[1.75rem] leading-none text-champagne">{String(i + 1).padStart(2, "0")}</span>
                <h3 className="t-heading-m">{k}</h3>
                <p className="text-[0.9375rem] text-ivory-muted">{v}</p>
              </li>
            ))}
          </ol>
          <ul className="grid gap-4 md:grid-cols-3">
            {[
              "We photograph or grade every image ourselves, so you look as good as you are.",
              "Partners aren’t listed publicly — guests meet you as part of the trip.",
              "Guests pay ONEX. Commercial terms are agreed with you directly.",
            ].map((x) => (
              <li key={x} className="flex gap-3 text-ivory-muted">
                <Icon name="check" size={18} className="mt-0.5 flex-none text-champagne" />
                {x}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="apply" className="surface-paper section">
        <div className="wrap grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
          <SectionHead label="Partner sign-up" title={<>Tell us about your business</>} intro="We review every application carefully and reply within seven business days." />
          <div className="border border-paper-line bg-paper-0 p-6 sm:p-10">
            <PlaceholderForm
              id="partner-apply"
              submitLabel="Send for review"
              note="Our team reviews every partner application and will be in touch with verified operators."
              fields={[
                { kind: "text", name: "business", label: "Business name", half: true },
                { kind: "select", name: "category", label: "Category", options: CATEGORIES.map(([k]) => k), half: true },
                {
                  kind: "select",
                  name: "city",
                  label: "City or area",
                  options: [...new Set([...ORIGINS.map((o) => o.name), ...DESTINATIONS.map((d) => d.city)])].concat("Other"),
                },
                { kind: "text", name: "contact", label: "Contact name", autoComplete: "name", half: true },
                { kind: "tel", name: "phone", label: "Phone", autoComplete: "tel", half: true },
                { kind: "email", name: "email", label: "Email", autoComplete: "email", half: true },
                { kind: "url", name: "link", label: "Website or Instagram (optional)", half: true },
                { kind: "textarea", name: "about", label: "In one or two lines, what makes your place good?" },
              ]}
            />
          </div>
        </div>
      </section>
    </>
  );
}
