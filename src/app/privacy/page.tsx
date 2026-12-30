import Link from "next/link";
import { LegalPage, CompanyDetails } from "@/components/legal/LegalPage";
import { VisitChoice } from "@/components/legal/VisitChoice";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Privacy policy",
  description: "What One X Destiny collects, why, who sees it, how long it is kept, and how to download or delete it.",
  path: "/privacy/",
});

export default function Page() {
  return (
    <LegalPage
      title="Privacy"
      slug="/privacy/"
      label="Policies"
      intro="What we collect, why, who sees it, how long we keep it, and how you take it back."
      sections={[
        { h: "What we collect", p: <p>Your name, email, phone and city when you enquire, apply or create an account. Traveller details, an emergency contact and payment status when you book. Messages you send us and reviews you write. We do not receive or store your card or bank details; the payment company handles those.</p> },
        { h: "Why, and on what basis", p: <p>To answer you, to run and support your trip, to take and refund payments, to keep the records the law requires, and to credit Scouts fairly. We rely on your consent, on the booking you ask us to carry out, and on legal duties. We never sell your data.</p> },
        { h: "Passports and ID", p: <><p>Some trips need a passport or ID for each traveller. We ask for it through a private link after you book, encrypt the details and photo, let only our team open them, and record each time they do. We don&rsquo;t store Aadhaar numbers.</p><p className="mt-3">You can also save a passport in your account, under Passports, so you don&rsquo;t type it for every trip. It&rsquo;s encrypted, only you can see the full number (after a code we email you), and our team can&rsquo;t open saved passports. You can change or delete it there any time.</p></> },
        {
          h: "How you found us",
          p: (
            <>
              <p>If you allow it, we save which link or site brought you, the first page you opened, and a random number in a cookie that lasts 30 days. It holds no name, phone number or IP address. If you then book or ask us something, we note what brought you. Say no and nothing is saved.</p>
              <VisitChoice />
            </>
          ),
        },
        { h: "Who we share it with", p: <p>Only what each needs: stays, transport, airlines and permit offices to arrange your trip; our payment company; our hosting, database and email providers; and authorities where the law requires it. Some of these providers process data outside India. A Scout sees only a first name, the last two digits of a phone number, city and stage for people they introduced.</p> },
        {
          h: "How long we keep it",
          p: (
            <ul className="grid list-disc gap-1.5 pl-5">
              <li>Passport and ID details: deleted 30 days after the trip, or sooner if the booking is cancelled.</li>
              <li>Passports saved in your account: deleted when you delete them, when they expire, or after a year without a trip that uses them.</li>
              <li>Visit records that never led to a booking or enquiry: 13 months.</li>
              <li>Booking, payment and invoice records: 8 years, as tax and company law require.</li>
              <li>Enquiries and support messages: 3 years after our last contact, unless you ask us to delete them sooner.</li>
              <li>Account details: until you delete your account.</li>
            </ul>
          ),
        },
        { h: "Your rights", p: <p>You can see and correct your details, download a copy, withdraw consent, and ask us to delete them. In your account, under <Link href="/account/profile/">personal information</Link>, you can download your data or delete your account. You can also nominate someone to act for you, or complain to the Data Protection Board of India if we don&rsquo;t resolve your complaint.</p> },
        { h: "Email", p: <p>We send what your booking needs. After a trip we ask for a review, twice at most. Marketing email goes only to people who asked for it, and every one has an unsubscribe link.</p> },
        { h: "Children", p: <p>Accounts and bookings are for adults. Details of anyone under 18 are given by their parent or guardian, and used only to run their trip.</p> },
        { h: "Security and breaches", p: <p>Connections are encrypted, access is limited to people who need it, and ID documents are encrypted again before they are stored. If a breach affects your data, we tell you and the Data Protection Board as the law requires.</p> },
        { h: "Contact and complaints", p: <CompanyDetails /> },
      ]}
    />
  );
}
