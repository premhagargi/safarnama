export interface ClubPerk {
  id: string;
  tag: string;
  title: string;
  summary: string;
  detail: string;
  icon: string;
}

export interface ClubTier {
  id: "explorer" | "member" | "patron";
  name: string;
  badge: string;
  subtitle: string;
  qualification: string;
  features: string[];
  highlight?: boolean;
}

export interface ClubArtefact {
  id: string;
  number: string;
  title: string;
  material: string;
  description: string;
}

export const CLUB_PERKS: ClubPerk[] = [
  {
    id: "unlisted-departures",
    tag: "Priority Access",
    title: "Unlisted & Small-Batch Departures",
    summary: "7-day priority window on seasonal circuits before they are listed publicly.",
    detail:
      "When we open high-altitude Spiti pass crossings before the snows, full-moon night walks on the White Rann, or root-bridge walks in the Meghalaya mist, Member seats open 7 days ahead of public listing. Groups are capped at 20 travellers.",
    icon: "compass",
  },
  {
    id: "room-upgrades",
    tag: "On Ground",
    title: "Heritage Haveli & Estate Upgrades",
    summary: "Complimentary best-category room upgrades across handpicked boutique properties.",
    detail:
      "Enjoy room upgrades upon arrival at our partner havelis in Jaisalmer and Udaipur, luxury tented camps in the desert, and colonial tea bungalows in the Khasi hills, subject to boutique availability.",
    icon: "castle",
  },
  {
    id: "trip-designer",
    tag: "Direct Line",
    title: "Named Expedition Designer",
    summary: "Direct WhatsApp line to the designer who walked the route.",
    detail:
      "Skip generic enquiry tickets. Members have direct, one-on-one WhatsApp access to their assigned trip designer for custom transit, extra rest days, dietary coordination, or bespoke regional extensions.",
    icon: "message",
  },
  {
    id: "local-insider",
    tag: "Experiences",
    title: "Private Regional Experiences",
    summary: "Complimentary private encounters included on every hosted circuit.",
    detail:
      "Every journey includes a private, unscripted moment reserved for members — such as a sunrise wooden boat with a Vedic historian in Varanasi, private dark-sky stargazing with an astronomer in Khuri, or a royal haveli courtyard dinner.",
    icon: "sparkles",
  },
  {
    id: "travel-ledger",
    tag: "Privilege",
    title: "The Travel Ledger (₹5,000 Credit)",
    summary: "₹5,000 credit automatically applied toward every subsequent journey.",
    detail:
      "Every time you complete a One X Destiny journey, ₹5,000 is credited to your member ledger toward your next adventure. Plus, you receive one Companion Invitation per season offering ₹2,500 welcome credit for a travel partner.",
    icon: "coins",
  },
  {
    id: "date-flexibility",
    tag: "Peace of Mind",
    title: "Zero-Fee Date Shifting",
    summary: "Reschedule departure dates without penalty up to 21 days before travel.",
    detail:
      "Life changes. Members can switch their departure date to any later cohort of the same circuit up to 21 days before day zero, with zero administrative fee or rescheduling surcharge.",
    icon: "calendar",
  },
];

export const CLUB_TIERS: ClubTier[] = [
  {
    id: "explorer",
    name: "Explorer",
    badge: "Guest",
    subtitle: "For curious travellers discovering the collection.",
    qualification: "Open to anyone on the site",
    features: [
      "Access to all 6 numbered destinations",
      "Standard unlockable itinerary plans & transit charts",
      "Public cohort departures (12–20 travellers)",
      "Standard booking & travel host coordination",
    ],
  },
  {
    id: "member",
    name: "Member",
    badge: "The Fellowship",
    subtitle: "For travellers who have completed their first journey or joined Batch Nº 001.",
    qualification: "Automatic upon 1 completed trip, or accepted invitation",
    highlight: true,
    features: [
      "7-day priority booking on all seasonal departures",
      "Solid milled brass luggage tag engraved with Member ID",
      "₹5,000 Travel Ledger credit on every subsequent journey",
      "Direct WhatsApp line to named Expedition Designer",
      "Zero-fee date shifting up to 21 days prior to departure",
      "Small groups, 20 travellers at most",
    ],
  },
  {
    id: "patron",
    name: "Founding Patron",
    badge: "Batch Nº 001",
    subtitle: "For our most frequent explorers and founding patrons.",
    qualification: "3+ completed journeys or curated Founding Cohort",
    features: [
      "All Member privileges included",
      "Guaranteed best-room boutique upgrade at havelis & estates",
      "Private bespoke route adjustments & private vehicle options",
      "Annual Companion Pass (₹2,500 friend credit on their 1st trip)",
      "Collector's slipcase folio for numbered destination cards",
      "Invitations to private seasonal preview dinners with historians",
    ],
  },
];

export const CLUB_ARTEFACTS: ClubArtefact[] = [
  {
    id: "brass-tag",
    number: "01",
    title: "The Stamped Brass Tag",
    material: "Solid milled jeweler’s brass · 2.5mm",
    description:
      "Heavy, unlacquered brass that patinas with mountain rain and desert dust. Hand-stamped with your unique Member Number and the coordinates of your first completed journey.",
  },
  {
    id: "card-folio",
    number: "02",
    title: "The Destination Card Folio",
    material: "Hand-bound bookcloth & debossed gold foil",
    description:
      "A tailored archival slipcase crafted in Delhi to house the physical numbered cards handed to you at the end of every completed One X Destiny tour or vacation.",
  },
  {
    id: "field-journal",
    number: "03",
    title: "The Expedition Field Journal",
    material: "Top-grain veg-tanned leather · 120gsm recycled rag paper",
    description:
      "Gifted on your second journey. Features route sketches, blank altitude profiles, and dedicated pages for expedition host stamps.",
  },
];

export const CLUB_FAQS = [
  {
    q: "Is there an annual membership fee?",
    a: "No. The One X Destiny Club has no annual dues or subscription costs. Membership is earned by travelling with us, or extended by invitation to our founding cohort. We believe loyalty should be celebrated, not rented.",
  },
  {
    q: "How do I become a Member?",
    a: "You automatically become a Member the moment you complete your first Tour or Vacation with One X Destiny. If you haven't travelled with us yet, you can request an invitation below to join Founding Cohort Batch Nº 001 for early booking privileges.",
  },
  {
    q: "How does the ₹5,000 Travel Ledger credit work?",
    a: "After completing your first journey, a ₹5,000 credit is credited to your Member ID. When you book your next journey, this is deducted directly from your final payment balance. Credits do not expire as long as your membership is active.",
  },
  {
    q: "Can I bring a friend or partner on my membership?",
    a: "Yes. All members receive companion allocation: you can book seats for up to 3 guests in your cohort under your member benefits, including unlisted departure access and cohort priority.",
  },
  {
    q: "How does zero-fee date shifting work?",
    a: "If your schedule shifts, you can change your departure date to any future available date for the same circuit up to 21 days before departure without any penalty or administrative charge.",
  },
  {
    q: "What if I have already travelled with One X Destiny before?",
    a: "Use the 'Check Member Status' tab on this page with the phone number you booked under. The system will look up your record, display your Member ID, active tier, and available journey credits immediately.",
  },
];
