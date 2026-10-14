/**
 * ════════════════════════════════════════════════════════════════════
 *  PLACEHOLDER TRIPS — NOT STAKEHOLDER-APPROVED.
 *
 *  Names, itineraries, stays, dates, prices and seat counts below are
 *  provisional examples written to exercise the design. The real package
 *  list replaces this file. Keep the shape (src/data/types.ts) and every
 *  page, card, filter, sitemap entry and JSON-LD block updates on its own.
 *
 *  Prices follow the plan's working hypothesis for Tours
 *  (~₹12,000–22,000 per person, twin share) but are NOT proposed figures.
 *  Seat counts are static samples — live availability arrives with the
 *  backend (plan §4).
 *
 *  To go live with a trip: replace its content, set `provisional: false`.
 * ════════════════════════════════════════════════════════════════════
 */
import type { Trip } from "./types";

const STANDARD_EXCLUDED = [
  "Personal shopping and tips",
  "Anything not listed under Included",
  "Travel insurance (recommended)",
];

export const TRIPS: Trip[] = [
  /* ─────────────────────────────── TOURS ─────────────────────────────── */
  {
    slug: "hyderabad-old-city",
    type: "tour",
    destination: "hyderabad",
    name: "Hyderabad: The Old City",
    subline: "Four centuries of the Old City, in two nights.",
    days: 3,
    nights: 2,
    pace: "Moderate",
    groupSize: "12–30 travellers",
    bestFor: "First-timers, food people, solo joiners",
    why: [
      "Hyderabad is usually done as a list: Charminar, Golconda, a biryani, a pearl shop. We built this trip the other way round, around the hours when the Old City is at its best.",
      "You arrive at dawn after an overnight transit, start with an Irani breakfast, and spend the first evening at Charminar after the day-trippers have gone. The second day goes to the Qutb Shahi Tombs at first light and a long table of Hyderabadi food.",
      "Nothing is rushed. Walking is real but gentle, and there is always a car for the long stretches.",
    ],
    curatorNote:
      "The best version of Hyderabad happens between 06:00 and 09:00, and again after 20:00. The trip is timed around both.",
    experiences: [
      { name: "Irani Morning", line: "Chai, Osmania biscuits and the city waking up.", when: "Day 01 · 07:30" },
      { name: "Old City Walk", line: "Lanes, courtyards and a local historian.", when: "Day 01 · 16:30" },
      { name: "Charminar After Dark", line: "The monument lit, the lanes still busy.", when: "Day 01 · 20:00" },
      { name: "The Qutb Shahi Hour", line: "Tombs and stepwells at first light.", when: "Day 02 · 06:15" },
      { name: "The Bangle Lane", line: "Laad Bazaar with someone who knows it.", when: "Day 02 · 17:00" },
      { name: "The Biryani Table", line: "A long dinner, served from the deg.", when: "Day 02 · 20:30" },
    ],
    transit: {
      bengaluru: [
        { depart: "Day 0 · 21:30", from: "Majestic, Bay 4", arrive: "Day 1 · 07:00", to: "Hyderabad", mode: "Overnight AC sleeper coach" },
      ],
      hubballi: [
        { depart: "Day 0 · 20:00", from: "Hubballi bus stand", arrive: "Day 1 · 06:30", to: "Hyderabad", mode: "Overnight AC sleeper coach" },
      ],
      belagavi: [
        { depart: "Day 0 · 19:30", from: "Belagavi CBT", arrive: "Day 1 · 06:45", to: "Hyderabad", mode: "Overnight AC sleeper coach" },
      ],
    },
    assembly: "Day 1 · 07:30 · Hotel lobby, Old City",
    itinerary: [
      {
        day: 1,
        title: "The Old City after dark",
        rows: [
          { time: "07:30", title: "Assembly and check-in", line: "Bags down, freshen up.", kind: "logistics" },
          { time: "08:00", title: "Irani Morning", line: "Breakfast at a century-old café.", kind: "experience", duration: "1h" },
          { time: "10:00", title: "Rest", line: "The overnight was long. Sleep.", kind: "free", duration: "4h" },
          { time: "14:00", title: "Lunch", line: "Hotel or a short walk away.", kind: "meal" },
          { time: "16:30", title: "Old City Walk", line: "Chowmahalla Palace and the lanes around it.", kind: "experience", duration: "2.5h" },
          { time: "20:00", title: "Charminar After Dark", line: "The monument, lit, with a guide.", kind: "experience", duration: "1.5h" },
          { time: "21:30", title: "Dinner", line: "Street food, chosen by your Host.", kind: "meal" },
        ],
      },
      {
        day: 2,
        title: "Tombs at dawn, a long table at night",
        rows: [
          { time: "06:15", title: "The Qutb Shahi Hour", line: "Tombs and the restored stepwell, before the gates get busy.", kind: "experience", duration: "2h" },
          { time: "09:00", title: "Breakfast", kind: "meal" },
          { time: "11:00", title: "Golconda, briefly", line: "The fort's lower levels and the acoustic gate.", kind: "experience", duration: "2h" },
          { time: "14:00", title: "Afternoon free", line: "Pool, nap or the Salar Jung Museum.", kind: "free" },
          { time: "17:00", title: "The Bangle Lane", line: "Laad Bazaar with someone who knows the shops.", kind: "experience", duration: "1.5h" },
          { time: "20:30", title: "The Biryani Table", line: "A long dinner. Your Destination Card is handed over here.", kind: "experience", duration: "2h" },
        ],
      },
      {
        day: 3,
        title: "A slow morning, then home",
        rows: [
          { time: "08:00", title: "Breakfast", kind: "meal" },
          { time: "09:30", title: "Morning free", line: "Last walk, last chai.", kind: "free" },
          { time: "12:00", title: "Check-out", kind: "logistics" },
          { time: "20:30", title: "Return transit", line: "Overnight to your origin city.", kind: "logistics" },
        ],
      },
    ],
    stay: {
      type: "Heritage boutique hotel near the Old City",
      name: "Placeholder: a heritage boutique hotel (to be confirmed)",
      room: "Twin share, en-suite",
      checkIn: "Day 1 · early check-in arranged",
      checkOut: "Day 3 · 12:00",
      nights: 2,
    },
    food: {
      summary: "Most meals included",
      detail: [
        "Day 1: breakfast, dinner",
        "Day 2: breakfast, dinner (The Biryani Table)",
        "Day 3: breakfast",
        "Vegetarian, Jain and allergy needs handled — tell us at booking.",
      ],
    },
    included: [
      "Return transit from your origin city",
      "2 nights, twin share",
      "Meals as listed",
      "All Experiences and entry fees",
      "An ONEX Host throughout",
      "Your numbered Destination Card",
    ],
    excluded: ["Lunches", ...STANDARD_EXCLUDED],
    departures: [
      {
        id: "hyd-2026-11-13",
        start: "2026-11-13",
        end: "2026-11-16",
        origins: [
          { city: "bengaluru", pricePerPerson: 16900, singleSupplement: 5200, seatsTotal: 30, seatsAvailable: 14, minSeats: 12, status: "confirmed", pickup: "Majestic, Bay 4" },
          { city: "hubballi", pricePerPerson: 15900, singleSupplement: 5200, seatsTotal: 20, seatsAvailable: 11, minSeats: 12, status: "open", pickup: "Hubballi bus stand" },
          { city: "belagavi", pricePerPerson: 15900, singleSupplement: 5200, seatsTotal: 20, seatsAvailable: 17, minSeats: 12, status: "open", pickup: "Belagavi CBT" },
        ],
      },
      {
        id: "hyd-2026-12-11",
        start: "2026-12-11",
        end: "2026-12-14",
        origins: [
          { city: "bengaluru", pricePerPerson: 16900, singleSupplement: 5200, seatsTotal: 30, seatsAvailable: 26, minSeats: 12, status: "open", pickup: "Majestic, Bay 4" },
          { city: "hubballi", pricePerPerson: 15900, singleSupplement: 5200, seatsTotal: 20, seatsAvailable: 20, minSeats: 12, status: "open", pickup: "Hubballi bus stand" },
        ],
      },
      {
        id: "hyd-2027-01-22",
        start: "2027-01-22",
        end: "2027-01-25",
        origins: [
          { city: "bengaluru", pricePerPerson: 17900, singleSupplement: 5200, seatsTotal: 30, seatsAvailable: 30, minSeats: 12, status: "open", pickup: "Majestic, Bay 4" },
        ],
      },
    ],
    faqs: [
      { q: "How hard is the walking?", a: "About 6–8 km a day at an easy pace, mostly on flat lanes. Cars cover every long stretch." },
      { q: "Can I join solo?", a: "Yes. Choose “Pair me” to share a twin room with another solo traveller of the same gender, or pay the single supplement for a room to yourself." },
      { q: "What if the departure doesn’t reach 12 travellers?", a: "Seven days before departure we either move you onto another city’s transit at our cost or cancel with a full refund. You are told the status at every step." },
      { q: "Is the food suitable for vegetarians?", a: "Yes. Every meal has vegetarian options, and the Biryani Table has a vegetarian deg." },
    ],
    seo: {
      title: "Hyderabad Old City weekend trip from Bengaluru",
      description:
        "A 3-day guided Hyderabad trip from Bengaluru, Hubballi and Belagavi: Charminar after dark, the Qutb Shahi Tombs at dawn, a long biryani dinner and a Host throughout.",
    },
    provisional: true,
  },

  {
    slug: "hampi-boulder-kingdom",
    type: "tour",
    destination: "hampi",
    name: "Hampi: The Boulder Kingdom",
    subline: "Vijayanagara at sunrise, the river at dusk.",
    days: 3,
    nights: 2,
    pace: "Active",
    groupSize: "12–24 travellers",
    bestFor: "Walkers, photographers, history readers",
    why: [
      "Hampi is too big to see from a bus and too hot to see at noon. We start before sunrise, rest through the afternoon, and go back out when the granite turns orange.",
      "A historian walks the Royal Enclosure with you; a coracle crosses the Tungabhadra; Matanga Hill gives you the sunrise most people only see in photographs.",
    ],
    curatorNote: "Pack proper shoes. The best views here are earned on rock.",
    experiences: [
      { name: "Matanga Sunrise", line: "A short climb for the whole valley at first light.", when: "Day 01 · 05:45" },
      { name: "The Stone Chariot", line: "Vittala temple before the crowds.", when: "Day 01 · 08:30" },
      { name: "The Royal Enclosure", line: "With a historian, not a script.", when: "Day 01 · 16:30" },
      { name: "Coracle at Dusk", line: "Across the Tungabhadra in a woven boat.", when: "Day 02 · 17:30" },
      { name: "Hippie Island Supper", line: "Dinner by the paddy fields.", when: "Day 02 · 20:00" },
    ],
    transit: {
      bengaluru: [{ depart: "Day 0 · 22:00", from: "Majestic, Bay 4", arrive: "Day 1 · 05:00", to: "Hosapete", mode: "Overnight AC sleeper coach" }],
      hubballi: [{ depart: "Day 1 · 02:00", from: "Hubballi bus stand", arrive: "Day 1 · 05:00", to: "Hosapete", mode: "AC tempo traveller" }],
    },
    assembly: "Day 1 · 05:15 · Hosapete, then on to Hampi",
    itinerary: [
      {
        day: 1,
        title: "Sunrise, the chariot, the enclosure",
        rows: [
          { time: "05:45", title: "Matanga Sunrise", kind: "experience", duration: "1.5h" },
          { time: "07:30", title: "Breakfast", kind: "meal" },
          { time: "08:30", title: "The Stone Chariot", line: "Vittala temple complex.", kind: "experience", duration: "2h" },
          { time: "11:00", title: "Check-in and rest", kind: "free" },
          { time: "16:30", title: "The Royal Enclosure", line: "Lotus Mahal, the stepped tank, the elephant stables.", kind: "experience", duration: "2.5h" },
          { time: "20:00", title: "Dinner", kind: "meal" },
        ],
      },
      {
        day: 2,
        title: "Across the river",
        rows: [
          { time: "07:00", title: "Breakfast", kind: "meal" },
          { time: "08:00", title: "Hemakuta Hill and the bazaar", kind: "experience", duration: "2.5h" },
          { time: "12:00", title: "Afternoon free", kind: "free" },
          { time: "17:30", title: "Coracle at Dusk", kind: "experience", duration: "1h" },
          { time: "20:00", title: "Hippie Island Supper", line: "Your Destination Card is handed over here.", kind: "experience" },
        ],
      },
      {
        day: 3,
        title: "One last walk",
        rows: [
          { time: "07:00", title: "Optional sunrise at Hemakuta", kind: "free" },
          { time: "09:00", title: "Breakfast and check-out", kind: "logistics" },
          { time: "21:00", title: "Return transit", kind: "logistics" },
        ],
      },
    ],
    stay: { type: "Boutique stay with a pool, near the ruins", name: "Placeholder: boutique stay (to be confirmed)", room: "Twin share, en-suite", checkIn: "Day 1 · 11:00", checkOut: "Day 3 · 11:00", nights: 2 },
    food: { summary: "Breakfasts and dinners included", detail: ["Day 1: breakfast, dinner", "Day 2: breakfast, dinner", "Day 3: breakfast"] },
    included: ["Return transit from your origin city", "2 nights, twin share", "Meals as listed", "Historian-led walks and entry fees", "Coracle crossing", "An ONEX Host throughout", "Your numbered Destination Card"],
    excluded: ["Lunches", ...STANDARD_EXCLUDED],
    departures: [
      {
        id: "hmp-2026-11-27",
        start: "2026-11-27",
        end: "2026-11-30",
        origins: [
          { city: "bengaluru", pricePerPerson: 14900, singleSupplement: 4200, seatsTotal: 24, seatsAvailable: 9, minSeats: 12, status: "confirmed", pickup: "Majestic, Bay 4" },
          { city: "hubballi", pricePerPerson: 12900, singleSupplement: 4200, seatsTotal: 12, seatsAvailable: 8, minSeats: 6, status: "open", pickup: "Hubballi bus stand" },
        ],
      },
      {
        id: "hmp-2027-01-08",
        start: "2027-01-08",
        end: "2027-01-11",
        origins: [{ city: "bengaluru", pricePerPerson: 14900, singleSupplement: 4200, seatsTotal: 24, seatsAvailable: 24, minSeats: 12, status: "open", pickup: "Majestic, Bay 4" }],
      },
    ],
    faqs: [
      { q: "How fit do I need to be?", a: "Comfortable walking 10 km a day over uneven rock, with rests. The Matanga climb is short but steep." },
      { q: "When is it hot?", a: "From March onward. Departures run November to February." },
    ],
    seo: {
      title: "Hampi weekend trip from Bengaluru and Hubballi",
      description:
        "A 3-day guided Hampi trip: Matanga sunrise, the Stone Chariot before the crowds, a historian in the Royal Enclosure and a coracle at dusk.",
    },
    provisional: true,
  },

  {
    slug: "gokarna-coast-and-karst",
    type: "tour",
    destination: "gokarna",
    name: "Gokarna: Coast and Karst",
    subline: "Headland beaches on foot, Yana’s black towers inland.",
    days: 3,
    nights: 2,
    pace: "Active",
    groupSize: "12–20 travellers",
    bestFor: "Walkers, small circles of friends",
    why: [
      "Most Gokarna trips are a beach and a boat. This one walks the headland trail between four beaches, then drives inland to the karst towers of Yana.",
      "Evenings are early and quiet. The stay is on the far end of the coast, away from the music.",
    ],
    curatorNote: "The coast walk is the trip. Everything else is rest between walks.",
    experiences: [
      { name: "The Headland Walk", line: "Kudle to Paradise, on foot.", when: "Day 01 · 07:00" },
      { name: "Temple Town Evening", line: "Mahabaleshwar temple and the car street.", when: "Day 01 · 18:00" },
      { name: "The Yana Towers", line: "Black karst rising from the forest.", when: "Day 02 · 08:00" },
      { name: "Fish Thali by the Sea", line: "Lunch where the boats come in.", when: "Day 02 · 13:30" },
    ],
    transit: {
      bengaluru: [{ depart: "Day 0 · 21:00", from: "Majestic, Bay 4", arrive: "Day 1 · 06:00", to: "Gokarna", mode: "Overnight AC sleeper coach" }],
      hubballi: [{ depart: "Day 1 · 02:30", from: "Hubballi bus stand", arrive: "Day 1 · 06:00", to: "Gokarna", mode: "AC tempo traveller" }],
      mangaluru: [{ depart: "Day 1 · 01:30", from: "Mangaluru, Hampankatta", arrive: "Day 1 · 06:00", to: "Gokarna", mode: "AC tempo traveller" }],
    },
    assembly: "Day 1 · 06:15 · Gokarna",
    itinerary: [
      {
        day: 1,
        title: "Four beaches on foot",
        rows: [
          { time: "06:30", title: "Breakfast", kind: "meal" },
          { time: "07:00", title: "The Headland Walk", kind: "experience", duration: "4h" },
          { time: "12:00", title: "Check-in and rest", kind: "free" },
          { time: "18:00", title: "Temple Town Evening", kind: "experience", duration: "2h" },
          { time: "20:30", title: "Dinner", kind: "meal" },
        ],
      },
      {
        day: 2,
        title: "Inland to Yana",
        rows: [
          { time: "07:00", title: "Breakfast", kind: "meal" },
          { time: "08:00", title: "The Yana Towers", kind: "experience", duration: "4h" },
          { time: "13:30", title: "Fish Thali by the Sea", kind: "experience" },
          { time: "16:00", title: "Afternoon free", kind: "free" },
          { time: "20:00", title: "Dinner on the beach", line: "Your Destination Card is handed over here.", kind: "experience" },
        ],
      },
      {
        day: 3,
        title: "A swim, then home",
        rows: [
          { time: "07:00", title: "Morning free", kind: "free" },
          { time: "10:00", title: "Brunch and check-out", kind: "logistics" },
          { time: "20:00", title: "Return transit", kind: "logistics" },
        ],
      },
    ],
    stay: { type: "Cliffside cottages on a quiet beach", name: "Placeholder: cliffside cottages (to be confirmed)", room: "Twin share cottage", checkIn: "Day 1 · 12:00", checkOut: "Day 3 · 10:00", nights: 2 },
    food: { summary: "Most meals included", detail: ["Day 1: breakfast, dinner", "Day 2: breakfast, lunch, dinner", "Day 3: brunch"] },
    included: ["Return transit from your origin city", "2 nights, twin share", "Meals as listed", "Guided walks and the Yana drive", "An ONEX Host throughout", "Your numbered Destination Card"],
    excluded: STANDARD_EXCLUDED,
    departures: [
      {
        id: "gok-2026-12-04",
        start: "2026-12-04",
        end: "2026-12-07",
        origins: [
          { city: "bengaluru", pricePerPerson: 13900, singleSupplement: 3900, seatsTotal: 20, seatsAvailable: 12, minSeats: 12, status: "open", pickup: "Majestic, Bay 4" },
          { city: "mangaluru", pricePerPerson: 12400, singleSupplement: 3900, seatsTotal: 10, seatsAvailable: 10, minSeats: 6, status: "open", pickup: "Hampankatta" },
          { city: "hubballi", pricePerPerson: 12400, singleSupplement: 3900, seatsTotal: 10, seatsAvailable: 7, minSeats: 6, status: "open", pickup: "Hubballi bus stand" },
        ],
      },
      {
        id: "gok-2027-02-05",
        start: "2027-02-05",
        end: "2027-02-08",
        origins: [{ city: "bengaluru", pricePerPerson: 13900, singleSupplement: 3900, seatsTotal: 20, seatsAvailable: 20, minSeats: 12, status: "open", pickup: "Majestic, Bay 4" }],
      },
    ],
    faqs: [
      { q: "Is the coast walk safe?", a: "It follows an established trail with a local guide. Some short sections are rocky; your Host sets the pace." },
      { q: "Can I skip the walk?", a: "Yes — a boat can take you between beaches instead. Tell your Host the evening before." },
    ],
    seo: {
      title: "Gokarna and Yana weekend trip from Bengaluru",
      description:
        "A 3-day guided Gokarna trip from Bengaluru, Hubballi and Mangaluru: the headland beach walk, Yana’s karst towers and a quiet cliffside stay.",
    },
    provisional: true,
  },

  {
    slug: "pondicherry-french-quarter",
    type: "tour",
    destination: "pondicherry",
    name: "Puducherry: Two Quarters",
    subline: "Where the French town and the Tamil town meet.",
    days: 3,
    nights: 2,
    pace: "Easy",
    groupSize: "12–24 travellers",
    bestFor: "Couples, first trips with ONEX, slow travellers",
    why: [
      "The postcard Puducherry is one street of yellow walls. The real town is two quarters on either side of a canal, and the life that crosses it every morning.",
      "This is the gentlest trip we run: early walks, long lunches, a cycle to Auroville’s edge and an evening on the promenade.",
    ],
    curatorNote: "Bring a hat and an appetite. Leave the itinerary-ticking at home.",
    experiences: [
      { name: "Promenade at Dawn", line: "The sea wall before the city wakes.", when: "Day 01 · 06:00" },
      { name: "The Two Quarters Walk", line: "Across the canal with an architect.", when: "Day 01 · 16:30" },
      { name: "A Long Creole Lunch", line: "Franco-Tamil cooking in a family home.", when: "Day 02 · 13:00" },
      { name: "Cycle to the Forest", line: "An easy ride to Auroville’s edge.", when: "Day 02 · 07:00" },
    ],
    transit: {
      bengaluru: [{ depart: "Day 1 · 00:30", from: "Majestic, Bay 4", arrive: "Day 1 · 06:00", to: "Puducherry", mode: "Overnight AC sleeper coach" }],
      mysuru: [{ depart: "Day 0 · 22:00", from: "Mysuru, Suburban bus stand", arrive: "Day 1 · 06:15", to: "Puducherry", mode: "Overnight AC sleeper coach" }],
    },
    assembly: "Day 1 · 06:30 · White Town",
    itinerary: [
      {
        day: 1,
        title: "Sea wall and canal",
        rows: [
          { time: "06:30", title: "Promenade at Dawn", kind: "experience", duration: "1h" },
          { time: "08:00", title: "Breakfast and check-in", kind: "meal" },
          { time: "10:00", title: "Rest", kind: "free" },
          { time: "16:30", title: "The Two Quarters Walk", kind: "experience", duration: "2.5h" },
          { time: "20:00", title: "Dinner", kind: "meal" },
        ],
      },
      {
        day: 2,
        title: "Forest edge, long lunch",
        rows: [
          { time: "07:00", title: "Cycle to the Forest", kind: "experience", duration: "3h" },
          { time: "13:00", title: "A Long Creole Lunch", kind: "experience", duration: "2h" },
          { time: "15:30", title: "Afternoon free", kind: "free" },
          { time: "19:30", title: "Rooftop dinner", line: "Your Destination Card is handed over here.", kind: "experience" },
        ],
      },
      {
        day: 3,
        title: "Breakfast, bookshops, home",
        rows: [
          { time: "08:00", title: "Breakfast", kind: "meal" },
          { time: "09:30", title: "Morning free", kind: "free" },
          { time: "12:00", title: "Check-out", kind: "logistics" },
          { time: "22:30", title: "Return transit", kind: "logistics" },
        ],
      },
    ],
    stay: { type: "Restored heritage house in White Town", name: "Placeholder: heritage house (to be confirmed)", room: "Twin share, en-suite", checkIn: "Day 1 · 08:00 (early)", checkOut: "Day 3 · 12:00", nights: 2 },
    food: { summary: "Breakfasts, one lunch and dinners included", detail: ["Day 1: breakfast, dinner", "Day 2: breakfast, lunch, dinner", "Day 3: breakfast"] },
    included: ["Return transit from your origin city", "2 nights, twin share", "Meals as listed", "Guided walks and bicycles", "An ONEX Host throughout", "Your numbered Destination Card"],
    excluded: STANDARD_EXCLUDED,
    departures: [
      {
        id: "pdy-2026-11-20",
        start: "2026-11-20",
        end: "2026-11-23",
        origins: [
          { city: "bengaluru", pricePerPerson: 15400, singleSupplement: 4800, seatsTotal: 24, seatsAvailable: 4, minSeats: 12, status: "confirmed", pickup: "Majestic, Bay 4" },
          { city: "mysuru", pricePerPerson: 14900, singleSupplement: 4800, seatsTotal: 12, seatsAvailable: 0, minSeats: 6, status: "full", pickup: "Suburban bus stand" },
        ],
      },
      {
        id: "pdy-2027-01-15",
        start: "2027-01-15",
        end: "2027-01-18",
        origins: [
          { city: "bengaluru", pricePerPerson: 15400, singleSupplement: 4800, seatsTotal: 24, seatsAvailable: 21, minSeats: 12, status: "open", pickup: "Majestic, Bay 4" },
          { city: "mysuru", pricePerPerson: 14900, singleSupplement: 4800, seatsTotal: 12, seatsAvailable: 12, minSeats: 6, status: "open", pickup: "Suburban bus stand" },
        ],
      },
    ],
    faqs: [
      { q: "I can’t cycle. Can I still come?", a: "Yes. A car follows the ride and you can join at the forest edge." },
      { q: "Is this a good first trip with ONEX?", a: "It is the gentlest one we run — easy pace, short walks, long meals." },
    ],
    seo: {
      title: "Puducherry weekend trip from Bengaluru and Mysuru",
      description:
        "A 3-day guided Puducherry trip: the promenade at dawn, the French and Tamil quarters with an architect, a Creole lunch and a heritage stay.",
    },
    provisional: true,
  },

  /* ───────────────────────────── VACATIONS ───────────────────────────── */
  {
    slug: "coorg-estate-week",
    type: "vacation",
    destination: "coorg",
    name: "Coorg: The Estate Stay",
    subline: "Five nights on a working coffee estate.",
    days: 6,
    nights: 5,
    pace: "Easy",
    groupSize: "Up to 16 guests",
    bestFor: "Couples, families, people who need a real break",
    why: [
      "A Vacation is built around the stay, not the sights. This one is a planter’s bungalow on a working estate, a verandah facing the hills, and five nights of weather.",
      "Three mornings are guided — a plantation walk, a river, a hill at sunrise. The rest of the week is yours.",
    ],
    curatorNote: "If you’ve been meaning to read a long book, this is the week.",
    experiences: [
      { name: "The Estate Walk", line: "Coffee, pepper and cardamom with the planter.", when: "Day 02 · 07:30" },
      { name: "Bean to Cup", line: "Pick, pulp, dry, roast, brew.", when: "Day 03 · 10:00" },
      { name: "Mandalpatti Sunrise", line: "A jeep up the ridge before dawn.", when: "Day 04 · 05:00" },
      { name: "Kodava Table", line: "Pandi curry and kadambuttu, cooked at home.", when: "Day 05 · 20:00" },
    ],
    transit: {
      bengaluru: [{ depart: "Day 1 · 07:00", from: "Bengaluru, Mekhri Circle", arrive: "Day 1 · 13:00", to: "The estate", mode: "AC coach (optional — or drive yourself)" }],
      mysuru: [{ depart: "Day 1 · 09:30", from: "Mysuru, Ramaswamy Circle", arrive: "Day 1 · 13:00", to: "The estate", mode: "AC car (optional)" }],
    },
    assembly: "Day 1 · 14:00 · Check-in at the estate",
    itinerary: [
      { day: 1, title: "Arrive and slow down", rows: [
        { time: "14:00", title: "Check-in", kind: "logistics" },
        { time: "16:30", title: "Verandah tea", kind: "meal" },
        { time: "20:00", title: "Welcome dinner", kind: "meal" },
      ] },
      { day: 2, title: "The estate", rows: [
        { time: "07:30", title: "The Estate Walk", kind: "experience", duration: "2h" },
        { time: "10:00", title: "Day free", kind: "free" },
      ] },
      { day: 3, title: "Coffee, properly", rows: [
        { time: "10:00", title: "Bean to Cup", kind: "experience", duration: "3h" },
        { time: "14:00", title: "Afternoon free", kind: "free" },
      ] },
      { day: 4, title: "The ridge", rows: [
        { time: "05:00", title: "Mandalpatti Sunrise", kind: "experience", duration: "3.5h" },
        { time: "10:00", title: "Day free", kind: "free" },
      ] },
      { day: 5, title: "A day of nothing, then a feast", rows: [
        { time: "09:00", title: "Day free", line: "Pool, river, hammock.", kind: "free" },
        { time: "20:00", title: "Kodava Table", line: "Your Destination Card is handed over here.", kind: "experience" },
      ] },
      { day: 6, title: "Home", rows: [
        { time: "09:00", title: "Breakfast", kind: "meal" },
        { time: "11:00", title: "Check-out and return transit", kind: "logistics" },
      ] },
    ],
    stay: { type: "Planter’s bungalow on a working estate", name: "Placeholder: estate bungalow (to be confirmed)", room: "Double or twin, garden-facing", checkIn: "Day 1 · 14:00", checkOut: "Day 6 · 11:00", nights: 5 },
    food: { summary: "All meals included", detail: ["Breakfast, lunch and dinner every day", "Estate-grown coffee, always"] },
    included: ["5 nights in the estate bungalow", "All meals", "Guided mornings as listed", "Optional coach from Bengaluru or car from Mysuru", "An ONEX Host on call", "Your numbered Destination Card"],
    excluded: ["Spa treatments", ...STANDARD_EXCLUDED],
    departures: [
      {
        id: "crg-2026-12-20",
        start: "2026-12-20",
        end: "2026-12-25",
        origins: [{ city: "bengaluru", pricePerPerson: 38500, singleSupplement: 14000, seatsTotal: 16, seatsAvailable: 6, minSeats: 6, status: "confirmed", pickup: "Mekhri Circle" }],
      },
      {
        id: "crg-2027-02-14",
        start: "2027-02-14",
        end: "2027-02-19",
        origins: [
          { city: "bengaluru", pricePerPerson: 36500, singleSupplement: 14000, seatsTotal: 16, seatsAvailable: 16, minSeats: 6, status: "open", pickup: "Mekhri Circle" },
          { city: "mysuru", pricePerPerson: 35500, singleSupplement: 14000, seatsTotal: 6, seatsAvailable: 6, minSeats: 2, status: "open", pickup: "Ramaswamy Circle" },
        ],
      },
    ],
    faqs: [
      { q: "Can I drive myself?", a: "Yes. Transit is optional on Vacations; the price shown for transit includes it, and we show a stay-only price once booking opens." },
      { q: "Is it suitable for children?", a: "Yes. Families can book a twin room with an extra bed." },
    ],
    seo: {
      title: "Coorg coffee estate holiday from Bengaluru",
      description:
        "A 6-day stay-led Coorg Vacation on a working coffee estate: guided plantation mornings, Mandalpatti at sunrise, a Kodava dinner and long quiet afternoons.",
    },
    provisional: true,
  },

  {
    slug: "kabini-river-and-forest",
    type: "vacation",
    destination: "kabini",
    name: "Kabini: River and Forest",
    subline: "Four nights where the backwater meets the forest.",
    days: 5,
    nights: 4,
    pace: "Easy",
    groupSize: "Up to 14 guests",
    bestFor: "Wildlife watchers, couples, photographers",
    why: [
      "Kabini runs on forest time: out before dawn, back by ten, still through the heat, out again at four. We built the week around that rhythm and a lodge on the water.",
      "Two forest drives, a boat at dusk, a naturalist at dinner, and nothing else you have to do.",
    ],
    curatorNote: "Sightings are never promised. The quiet is.",
    experiences: [
      { name: "The First Drive", line: "Nagarahole at dawn with a naturalist.", when: "Day 02 · 06:00" },
      { name: "Backwater Boat", line: "The reservoir at dusk.", when: "Day 02 · 16:30" },
      { name: "Coracle Morning", line: "A slow float along the bank.", when: "Day 03 · 07:00" },
      { name: "Naturalist’s Table", line: "Dinner with the people who track the forest.", when: "Day 04 · 20:00" },
    ],
    transit: null,
    assembly: "Day 1 · 14:00 · Check-in at the lodge",
    itinerary: [
      { day: 1, title: "Arrive at the water", rows: [
        { time: "14:00", title: "Check-in", kind: "logistics" },
        { time: "17:00", title: "Sunset on the deck", kind: "free" },
        { time: "20:00", title: "Dinner", kind: "meal" },
      ] },
      { day: 2, title: "Forest and river", rows: [
        { time: "06:00", title: "The First Drive", kind: "experience", duration: "3.5h" },
        { time: "10:00", title: "Breakfast and rest", kind: "free" },
        { time: "16:30", title: "Backwater Boat", kind: "experience", duration: "1.5h" },
      ] },
      { day: 3, title: "Slow water", rows: [
        { time: "07:00", title: "Coracle Morning", kind: "experience", duration: "1.5h" },
        { time: "10:00", title: "Day free", kind: "free" },
      ] },
      { day: 4, title: "One more drive", rows: [
        { time: "06:00", title: "Second forest drive", kind: "experience", duration: "3.5h" },
        { time: "20:00", title: "Naturalist’s Table", line: "Your Destination Card is handed over here.", kind: "experience" },
      ] },
      { day: 5, title: "Home", rows: [
        { time: "08:00", title: "Breakfast", kind: "meal" },
        { time: "11:00", title: "Check-out", kind: "logistics" },
      ] },
    ],
    stay: { type: "Lodge on the backwater edge", name: "Placeholder: river lodge (to be confirmed)", room: "Water-facing double or twin", checkIn: "Day 1 · 14:00", checkOut: "Day 5 · 11:00", nights: 4 },
    food: { summary: "All meals included", detail: ["Breakfast, lunch and dinner every day", "Packed breakfast on drive mornings"] },
    included: ["4 nights at the lodge", "All meals", "Two forest drives with a naturalist", "Boat and coracle", "An ONEX Host on call", "Your numbered Destination Card"],
    excluded: ["Transport to the lodge (make your own way)", "Camera fees in the park", ...STANDARD_EXCLUDED],
    departures: [
      {
        id: "kab-2027-01-27",
        start: "2027-01-27",
        end: "2027-01-31",
        origins: [{ city: "bengaluru", pricePerPerson: 42500, singleSupplement: 16000, seatsTotal: 14, seatsAvailable: 10, minSeats: 6, status: "open", pickup: "Make your own way — check-in from 14:00" }],
      },
    ],
    faqs: [
      { q: "Do you arrange transport?", a: "Not for this Vacation. Most guests drive (about five hours from Bengaluru). We share directions and a recommended car service at booking." },
      { q: "Will we see a tiger?", a: "Maybe. Nobody can promise a sighting, and we won’t." },
    ],
    seo: {
      title: "Kabini wildlife holiday from Bengaluru",
      description:
        "A 5-day stay-led Kabini Vacation: forest drives with a naturalist, a boat at dusk, a coracle morning and a lodge on the backwater.",
    },
    provisional: true,
  },

  {
    slug: "alleppey-backwater-stay",
    type: "vacation",
    destination: "alleppey",
    name: "Alappuzha: The Backwater House",
    subline: "Six nights on the water, one day on a boat.",
    days: 7,
    nights: 6,
    pace: "Easy",
    groupSize: "Up to 12 guests",
    bestFor: "Long breaks, readers, families",
    why: [
      "The famous houseboat lane is crowded. A house on a quiet canal is not. This Vacation puts you in one for six nights, with a country boat for the day you want to move.",
      "Mornings start with the village waking up across the water. Afternoons are for nothing.",
    ],
    curatorNote: "The slowest trip we offer, on purpose.",
    experiences: [
      { name: "Country Boat Day", line: "The canals by kettuvallam, lunch on board.", when: "Day 03 · 08:00" },
      { name: "Toddy Shop Lunch", line: "Karimeen and tapioca, done right.", when: "Day 04 · 13:00" },
      { name: "Village at Dawn", line: "A canoe through the narrow canals.", when: "Day 05 · 06:30" },
    ],
    transit: null,
    assembly: "Day 1 · 14:00 · Check-in at the house",
    itinerary: [
      { day: 1, title: "Arrive", rows: [{ time: "14:00", title: "Check-in", kind: "logistics" }, { time: "20:00", title: "Dinner", kind: "meal" }] },
      { day: 2, title: "Stillness", rows: [{ time: "08:00", title: "Day free", kind: "free" }] },
      { day: 3, title: "On the water", rows: [{ time: "08:00", title: "Country Boat Day", kind: "experience", duration: "7h" }] },
      { day: 4, title: "A long lunch", rows: [{ time: "13:00", title: "Toddy Shop Lunch", kind: "experience" }] },
      { day: 5, title: "The narrow canals", rows: [{ time: "06:30", title: "Village at Dawn", kind: "experience", duration: "2h" }] },
      { day: 6, title: "Last full day", rows: [{ time: "20:00", title: "Farewell dinner", line: "Your Destination Card is handed over here.", kind: "experience" }] },
      { day: 7, title: "Home", rows: [{ time: "11:00", title: "Check-out", kind: "logistics" }] },
    ],
    stay: { type: "Restored house on a quiet canal", name: "Placeholder: canal house (to be confirmed)", room: "Double or twin, canal-facing", checkIn: "Day 1 · 14:00", checkOut: "Day 7 · 11:00", nights: 6 },
    food: { summary: "Breakfasts and dinners included", detail: ["Breakfast and dinner every day", "Lunch on the boat day"] },
    included: ["6 nights at the canal house", "Breakfasts, dinners and the boat-day lunch", "Country boat day and dawn canoe", "An ONEX Host on call", "Your numbered Destination Card"],
    excluded: ["Transport to Alappuzha (make your own way)", "Ayurvedic treatments", ...STANDARD_EXCLUDED],
    departures: [
      {
        id: "alp-2027-02-21",
        start: "2027-02-21",
        end: "2027-02-27",
        origins: [{ city: "bengaluru", pricePerPerson: 44900, singleSupplement: 18000, seatsTotal: 12, seatsAvailable: 12, minSeats: 4, status: "open", pickup: "Make your own way — check-in from 14:00" }],
      },
    ],
    faqs: [
      { q: "How do I get there?", a: "Fly to Kochi or take an overnight train to Alappuzha. We share options at booking." },
    ],
    seo: {
      title: "Alleppey backwater holiday — a quiet canal house",
      description:
        "A 7-day stay-led Alappuzha Vacation in a house on a quiet canal: a country boat day, a dawn canoe and a toddy-shop lunch.",
    },
    provisional: true,
  },
];
