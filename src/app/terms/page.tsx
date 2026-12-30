import Link from "next/link";
import { LegalPage, CompanyDetails } from "@/components/legal/LegalPage";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Terms",
  description: "The terms for booking and travelling with One X Destiny.",
  path: "/terms/",
});

export default function Page() {
  return (
    <LegalPage
      title="Terms"
      slug="/terms/"
      label="Policies"
      intro="The agreement between you and One X Destiny when you use this site, book, travel, scout or partner with us."
      sections={[
        { h: "Who can book", p: <p>You must be 18 or older. You book for everyone on the booking, confirm you have their permission to share their details, and are responsible for passing these terms on to them. Travellers must be 12 or older, and anyone under 18 travels with a parent or guardian on the same booking.</p> },
        {
          h: "Booking and payment",
          p: (
            <>
              <p>A booking is confirmed only when we have received payment and sent you a confirmation. Seats are held for a short time while you pay.</p>
              <p>The price shown at checkout is what you pay for what is listed as included. Anything not listed is not included. Prices include GST. On trips abroad, flights are not included unless the trip page says so. Any other tax the law requires us to collect, such as TCS on a trip abroad, is shown before you pay.</p>
              <p>If a price or description is plainly wrong, we tell you and you may keep the booking at the correct price or cancel with a full refund.</p>
            </>
          ),
        },
        { h: "Cancellations and changes", p: <p>The <Link href="/policies/cancellation/">cancellation policy</Link> is part of these terms.</p> },
        { h: "Documents, health and insurance", p: <p>You are responsible for holding a valid ID or passport, any visa and any vaccination the trip needs, and for giving us the details we ask for in time. Tell us before booking about any health condition, pregnancy or disability that may affect you on the trip; some routes are at high altitude or far from hospitals. On trips abroad, everyone must hold travel insurance covering medical care and evacuation for the whole trip; we may ask to see it. On trips in India we strongly recommend it. Visa fees are yours to pay, including where we apply for you. If a visa is refused before the trip, we refund what you paid less the visa fee.</p> },
        { h: "On the trip", p: <p>Follow your host&rsquo;s safety instructions, local law and the rules of the places you stay. We may ask someone to leave a trip, without refund, if their behaviour puts others at risk, breaks the law or harasses anyone. You pay for damage you cause.</p> },
        { h: "Services run by others", p: <p>Stays, transport and activities are provided by independent businesses under their own conditions. We choose them with care, and we are not responsible for loss caused by their acts where we have taken reasonable care in choosing them.</p> },
        { h: "Our responsibility", p: <p>We are not liable for delay or loss caused by events outside our control, such as weather, natural disasters, strikes, epidemics or government action. Where we are liable, it is limited to the price paid for the trip. Nothing here limits liability for death or personal injury caused by our negligence, or any right you have under consumer law.</p> },
        { h: "Reviews", p: <p>Reviews must be your own honest experience. We publish one only if you agree. We don&rsquo;t edit what you wrote, and we turn down only spam, abuse, personal details or reviews unrelated to the trip.</p> },
        { h: "The Destination Card", p: <p>Cards are issued for completed trips only. They have no cash value.</p> },
        { h: "Scout programme", p: <p>Scouts share trips and never collect payment. Points and rewards are credited only for confirmed bookings that travel, can be withdrawn for misuse, and are not wages.</p> },
        { h: "Partners", p: <p>Signing up implies no exclusivity and no payment commitment until a formal agreement is signed.</p> },
        { h: "Law and disputes", p: <p>Indian law applies. Courts in Bengaluru have jurisdiction, without taking away your right to approach a consumer commission where you live.</p> },
        { h: "Changes to these terms", p: <p>The terms in force when you book apply to that booking.</p> },
        { h: "Contact and complaints", p: <CompanyDetails /> },
      ]}
    />
  );
}
