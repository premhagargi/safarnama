/**
 * Help & FAQ content. Answers describe how the product is designed to work
 * (master plan v2). Anything that depends on a business decision not yet
 * made is phrased as "confirmed before booking opens" rather than invented.
 */
import type { FaqItem } from "./types";

export const HELP: { group: string; items: FaqItem[] }[] = [
  {
    group: "Choosing a trip",
    items: [
      { q: "What’s the difference between a Tour and a Vacation?", a: "A Tour is a guided group trip of two to four days on a fixed itinerary, with overnight transit from your city and a Host throughout. A Vacation is a longer, stay-led holiday: the stay is the point, with a few guided mornings and plenty of free time." },
      { q: "Why do you ask for my details before showing the full plan?", a: "So we can send you the plan and answer questions about that trip. The facts that decide whether you’re interested — photos, highlights, starting price, the next date and seats available — are always public. Day-by-day timings, hotel names and every date and price open after you save your name, phone and city once. You’re never asked again on that device." },
      { q: "Do I have to be on WhatsApp?", a: "No. WhatsApp updates are a separate, optional tick and are never needed to see a trip." },
      { q: "Can I travel solo?", a: "Yes, and many people do. Choose “Pair me” to share a twin room with another solo traveller of the same gender, or take a room to yourself for a single supplement." },
    ],
  },
  {
    group: "Booking and payment",
    items: [
      { q: "When does booking open?", a: "Bookings are open for all listed departures. Select your preferred date and departure city on any trip page to reserve your place, or use “Get first word” for custom departures." },
      { q: "How will I pay?", a: "On this website, through Razorpay: UPI, cards, netbanking and EMI. A booking is confirmed only after the payment is verified, and you get a WhatsApp confirmation within a minute." },
      { q: "Will I pay a deposit or the full amount?", a: "The full amount is paid at booking, with flexible EMI options available at checkout." },
      { q: "What if a departure doesn’t reach its minimum?", a: "Each city has a minimum group size, shown as “Confirms at 12 travellers · 09 in”. Seven days before departure, an under-minimum city is either moved onto another city’s transit at our cost or cancelled with a full refund." },
    ],
  },
  {
    group: "On the trip",
    items: [
      { q: "Who is the Host?", a: "A named One X Destiny person on the ground for every departure. They check everyone in, run the day, handle problems and hand over your card on the last evening." },
      { q: "What do I need to bring?", a: "For trips abroad we email a private link for your passport soon after you book; for trips in India we ask for ID only if a stay or permit needs it. A packing list arrives with your pickup reminder." },
      { q: "What about food restrictions?", a: "Tell us at booking. Vegetarian, Jain and common allergy needs are handled on every trip." },
    ],
  },
  {
    group: "The card",
    items: [
      { q: "How do I get a Destination Card?", a: "By completing a trip. Your Host hands it to you at the final dinner; the digital twin arrives on your phone the same evening." },
      { q: "What if I miss the handover?", a: "If you travelled but weren’t at the dinner, we post it to you." },
      { q: "Can I buy a card?", a: "No. Cards are only earned by travelling — that’s what makes them worth keeping." },
    ],
  },
  {
    group: "Scouts and partners",
    items: [
      { q: "What is a Scout?", a: "A college intern who shares One X Destiny trips with a personal link or QR code. Scouts earn points only for paid and travelled seats, and their rewards are trips and certificates, not cash." },
      { q: "If a Scout sent me, do I pay them?", a: "Never. Every booking is paid on this website. No money ever passes through a Scout." },
      { q: "I run a hotel or experience. How do I work with One X Destiny?", a: "Sign up on the Partners page. We review every application and only approved partners appear in itineraries." },
    ],
  },
];
