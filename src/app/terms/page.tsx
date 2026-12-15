import { LegalPage } from "@/components/legal/LegalPage";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Terms",
  description: "The terms for booking and travelling with One X Destiny, the Scout programme and partner sign-up.",
  path: "/terms/",
});

export default function Page() {
  return (
    <LegalPage
      title="Terms"
      slug="/terms/"
      label="Policies"
      intro="The agreement between you and One X Destiny when you book, travel, scout or partner with us."
      sections={[
        { h: "Booking", p: <p>When a booking is confirmed, what the price includes, and what you agree to when you pay.</p> },
        { h: "On the trip", p: <p>Conduct, safety, the Host’s role, and what happens if a traveller needs to leave early.</p> },
        { h: "The Destination Card", p: <p>Cards are issued for completed trips only. They have no cash value.</p> },
        { h: "Scout programme", p: <p>Intern status, how points and rewards work, certificate issue and revocation. Scouts never collect payment.</p> },
        { h: "Partners", p: <p>Signing up implies no exclusivity and no payment commitment until a formal agreement is signed.</p> },
        { h: "Company details", p: <p>One X Destiny is registered in Bengaluru, Karnataka, India. Registered address, GST and incorporation details are provided upon booking confirmation.</p> },
      ]}
    />
  );
}
