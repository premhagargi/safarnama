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
    title: "New dates, a week early",
    summary: "Members see and book new dates 7 days before everyone else.",
    detail:
      "When we open high-altitude Spiti pass crossings before the snows, full-moon night walks on the White Rann, or root-bridge walks in the Meghalaya mist, Member seats open 7 days ahead of public listing. Groups are capped at 20 travellers.",
    icon: "compass",
  },
  {
    id: "room-upgrades",
    tag: "On Ground",
    title: "A better room",
    summary: "We move you up to the best room at our partner havelis and stays, when one is free.",
    detail:
      "Enjoy room upgrades upon arrival at our partner havelis in Jaisalmer and Udaipur, luxury tented camps in the desert, and colonial tea bungalows in the Khasi hills, subject to boutique availability.",
    icon: "castle",
  },
  {
    id: "trip-designer",
    tag: "Direct Line",
    title: "Your own trip planner",
    summary: "A direct WhatsApp line to the person who planned the route.",
    detail:
      "Skip generic enquiry tickets. Members have direct, one-on-one WhatsApp access to their assigned trip designer for custom transit, extra rest days, dietary coordination, or bespoke regional extensions.",
    icon: "message",
  },
  {
    id: "local-insider",
    tag: "Experiences",
    title: "Something private on every trip",
    summary: "Like a sunrise boat with a historian in Varanasi, or a night with an astronomer in Khuri.",
    detail:
      "Every journey includes a private, unscripted moment reserved for members — such as a sunrise wooden boat with a Vedic historian in Varanasi, private dark-sky stargazing with an astronomer in Khuri, or a royal haveli courtyard dinner.",
    icon: "sparkles",
  },
  {
    id: "travel-ledger",
    tag: "Privilege",
    title: "₹5,000 towards your next trip",
    summary: "Added after every trip you finish, and taken off the next one.",
    detail:
      "Every time you complete a One X Destiny journey, ₹5,000 is credited to your member ledger toward your next adventure. Plus, you receive one Companion Invitation per season offering ₹2,500 welcome credit for a travel partner.",
    icon: "coins",
  },
  {
    id: "date-flexibility",
    tag: "Peace of Mind",
    title: "Change your dates free",
    summary: "Move to a later date of the same trip up to 21 days before you leave.",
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
    subtitle: "For anyone looking around.",
    qualification: "Before your first trip",
    features: [
      "Every place, date and price, with the full plan",
      "Tours of 20 people at most",
      "A host on every tour",
    ],
  },
  {
    id: "member",
    name: "Member",
    badge: "The Fellowship",
    subtitle: "For people who have travelled with us once, or joined by invitation.",
    qualification: "After one trip, or by invitation",
    highlight: true,
    features: [
      "New dates 7 days before everyone else",
      "₹5,000 off every trip after your first",
      "A brass luggage tag with your member number",
      "A direct WhatsApp line to your trip planner",
      "Free date changes up to 21 days before you leave",
    ],
  },
  {
    id: "patron",
    name: "Founding Patron",
    badge: "Batch Nº 001",
    subtitle: "For the people who travel with us most.",
    qualification: "After three trips, or by invitation",
    features: [
      "Everything a member gets",
      "The best room at havelis and stays, every time",
      "Changes to the route, or a car of your own",
      "₹2,500 off a friend's first trip, once a year",
      "A case for your collection of cards",
      "Invitations to small dinners before a season opens",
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
    q: "Is there a yearly fee?",
    a: "No, the club has no fees at all. You earn membership by travelling with us, or we invite you.",
  },
  {
    q: "How do I become a member?",
    a: "Finish your first tour or vacation and you're a member automatically. If you haven't travelled with us yet, you can ask for an invitation on this page.",
  },
  {
    q: "How does the ₹5,000 credit work?",
    a: "After your first trip we add ₹5,000 to your membership, and it comes off the price of your next one. It doesn't expire while you're a member.",
  },
  {
    q: "Can I bring a friend or partner on my membership?",
    a: "Yes. You can book for up to 3 guests on the same trip with your member benefits, early dates included.",
  },
  {
    q: "How do free date changes work?",
    a: "You can move to any later open date of the same trip, up to 21 days before you leave, and pay nothing extra.",
  },
  {
    q: "I've already travelled with you. Am I a member?",
    a: "Yes. Tap Check my membership at the top of this page and enter the phone number you booked with. You'll see your member number and any credit you have.",
  },
];
