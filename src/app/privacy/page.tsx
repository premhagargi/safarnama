import { LegalPage } from "@/components/legal/LegalPage";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Privacy policy",
  description: "What One X Destiny collects, why, how long it keeps it, and how to download or delete your data.",
  path: "/privacy/",
});

export default function Page() {
  return (
    <LegalPage
      title="Privacy"
      slug="/privacy/"
      label="Policies"
      intro="Written to India’s Digital Personal Data Protection rules: clear consent, a clear purpose, and your data back or deleted when you ask."
      sections={[
        { h: "What we collect", p: <p>Name, phone and city when you save details or get first word; traveller details when you book; Scout and partner application details. Nothing else is required.</p> },
        { h: "Why", p: <p>To contact you about the trips you asked about, to run your trip, and to credit Scouts fairly. Your data is never sold.</p> },
        { h: "How you found us", p: <p>When you arrive, we save which link or site brought you, the first page you opened, and a random number in a cookie that lasts 30 days. It holds no name, phone number or IP address. If you then book or ask us something, we keep a note of what brought you, so we know which of our posts and partners work.</p> },
        { h: "Reviews", p: <p>After a trip we email the lead guest to ask how it went, twice at most. A review goes on the site, under the name you choose, only if you tick the box that says we can publish it. Write to us to have it taken down.</p> },
        { h: "Passports and ID", p: <p>Some trips need a passport or ID for each traveller. We ask for it through a private link after you book, encrypt the details and photo, let only our team open them, and record each time they do. They are deleted 30 days after the trip, or sooner if the booking is cancelled. We may share them with airlines, hotels and permit offices to arrange your trip. We don&rsquo;t store Aadhaar numbers.</p> },
        { h: "Consent", p: <p>Contact consent and WhatsApp updates are separate ticks, never pre-ticked. You can withdraw either at any time.</p> },
        { h: "Scouts", p: <p>A Scout only ever sees masked details of people they introduced — first name, last two phone digits, city and stage — and cannot export them.</p> },
        { h: "Your rights", p: <p>Download your data or delete your account from your account page once accounts open, or by contacting us.</p> },
        { h: "Retention and security", p: <p>Retention periods and the breach-notification process are set with our legal review and published here.</p> },
        { h: "Data storage & security", p: <p>Your chosen departure city and preferences are saved locally on your device for ease of browsing. What you send us travels over an encrypted connection and is kept in an access-controlled database.</p> },
      ]}
    />
  );
}
