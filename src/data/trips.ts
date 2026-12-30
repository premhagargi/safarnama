/**
 * TRIPS — the curated One X Destiny collection.
 *
 * ⚠ DRAFT CONTENT. Every price, date, seat count, stay name, transit time and
 * itinerary row below was written as a realistic *draft* so the site could be
 * built and reviewed end to end. None of it is a confirmed operation.
 * `provisional: true` keeps price markup out of Google (see lib/seo.ts).
 * Before taking real payments: replace the figures with confirmed ones, set
 * `provisional: false`, then run `npm run db:seed` to refresh the packages.
 *
 * Four Tours (fixed dates, transit from your origin city, a Host throughout)
 * and three Vacations (stay-led, you make your own way, the itinerary starts
 * at check-in).
 */
import type { Trip } from "./types";

const STANDARD_EXCLUDED = [
  "Personal shopping and tips",
  "Anything not listed under Included",
  "Travel insurance (recommended)",
];

/** Trips abroad: insurance is required (Prem, 30 Dec 2026), so it isn't "recommended". */
const ABROAD_EXCLUDED = [
  "Personal shopping and tips",
  "Anything not listed under Included",
  "Travel insurance with medical and evacuation cover (required)",
];

export const TRIPS: Trip[] = [
  /* ─────────────────────────────── TOURS ─────────────────────────────── */
  {
    slug: "spiti-high-desert-circuit",
    type: "tour",
    destination: "spiti",
    name: "Spiti: The High Desert",
    subline: "Eight nights above three thousand metres, taken slowly.",
    days: 9,
    nights: 8,
    pace: "Active",
    groupSize: "10–16 travellers",
    bestFor: "Walkers, photographers, people who like quiet",
    why: [
      "Almost every Spiti itinerary sold in India is too fast. They climb from Shimla or Manali to 4,200 metres in three days, and travellers spend the best part of the trip with a headache, in a car, watching the valley through glass.",
      "This one is built around acclimatisation. You gain height in stages, sleep two nights at each of the first two altitudes, and only go over the high passes once your body has caught up. The result is that the walking days — Dhankar to the lake, the Pin valley, the ridge above Komic — are days you can actually enjoy.",
      "There is no WiFi worth the name after the fourth day, and that is part of the design.",
    ],
    curatorNote:
      "If you take one thing from this trip, take the hour after dinner at Langza, outside, with the lights off. At 4,400 metres with no moon, the sky is a different object.",
    experiences: [
      { name: "The Kinnaur Road", line: "The old Hindustan–Tibet road along the Sutlej gorge.", when: "Day 02 · 08:00" },
      { name: "Nako, before the buses", line: "The lake village and its 11th-century monastery at first light.", when: "Day 03 · 06:30" },
      { name: "Tabo's Mud Halls", line: "A thousand-year-old monastery, by torchlight, with the keeper.", when: "Day 04 · 16:00" },
      { name: "Dhankar to the Lake", line: "A two-hour climb to a glacial lake above the old fort-monastery.", when: "Day 05 · 07:00" },
      { name: "The Pin Valley", line: "The one green valley in Spiti, and the road to Mudh.", when: "Day 06 · 09:00" },
      { name: "Komic and Langza", line: "Two of the highest villages with year-round residents, and a fossil hunt.", when: "Day 07 · 10:00" },
      { name: "Key, at evening prayer", line: "The valley's largest monastery during the day's last session.", when: "Day 08 · 17:30" },
    ],
    transit: {
      delhi: [
        { depart: "Day 0 · 17:30", from: "Kashmere Gate ISBT", arrive: "Day 1 · 06:00", to: "Shimla", mode: "Overnight AC Volvo coach" },
      ],
      mumbai: [
        { depart: "Day 0 · 11:40", from: "Mumbai T2", arrive: "Day 0 · 14:00", to: "Delhi, then Shimla coach", mode: "Flight, then overnight coach" },
      ],
      bengaluru: [
        { depart: "Day 0 · 09:15", from: "Bengaluru T2", arrive: "Day 0 · 12:05", to: "Delhi, then Shimla coach", mode: "Flight, then overnight coach" },
      ],
    },
    assembly: "Day 1 · 07:00 · The Mall, Shimla",
    itinerary: [
      {
        day: 1,
        title: "Shimla — 2,200 m",
        rows: [
          { time: "07:00", title: "Assembly and breakfast", line: "Meet your Host. Altitude briefing over breakfast.", kind: "logistics" },
          { time: "10:00", title: "Check-in and rest", line: "The overnight was long. Nothing is scheduled.", kind: "free", duration: "4h" },
          { time: "16:00", title: "A walk on the ridge", line: "Easy, 4 km, to start the acclimatisation properly.", kind: "experience", duration: "2h" },
          { time: "20:00", title: "Dinner", kind: "meal" },
        ],
      },
      {
        day: 2,
        title: "The Kinnaur road to Sangla — 2,700 m",
        rows: [
          { time: "08:00", title: "The Kinnaur Road", line: "The Sutlej gorge, apple country, and the old road's cut-rock sections.", kind: "experience", duration: "7h" },
          { time: "13:00", title: "Lunch on the road", kind: "meal" },
          { time: "17:00", title: "Sangla check-in", line: "Baspa valley. First night above 2,500 m.", kind: "logistics" },
          { time: "19:30", title: "Dinner, early night", kind: "meal" },
        ],
      },
      {
        day: 3,
        title: "Nako — 3,600 m",
        rows: [
          { time: "06:30", title: "Nako, before the buses", line: "We leave early to have the lake and the monastery to ourselves.", kind: "experience", duration: "2h" },
          { time: "11:00", title: "Drive to Nako village", line: "Through Khab and the Spiti–Sutlej confluence.", kind: "logistics", duration: "4h" },
          { time: "16:00", title: "Rest and hydration", line: "Second altitude step. The Host checks everyone.", kind: "free" },
          { time: "19:30", title: "Dinner", kind: "meal" },
        ],
      },
      {
        day: 4,
        title: "Tabo — 3,280 m",
        rows: [
          { time: "08:30", title: "Breakfast", kind: "meal" },
          { time: "10:00", title: "Gue, briefly", line: "The 500-year-old mummified monk, and the road above the Spiti river.", kind: "experience", duration: "1.5h" },
          { time: "14:00", title: "Tabo check-in and lunch", kind: "meal" },
          { time: "16:00", title: "Tabo's Mud Halls", line: "The 996 CE monastery. No photography inside; a torch and the keeper instead.", kind: "experience", duration: "2h" },
          { time: "20:00", title: "Dinner", kind: "meal" },
        ],
      },
      {
        day: 5,
        title: "Dhankar and the lake",
        rows: [
          { time: "07:00", title: "Dhankar to the Lake", line: "A 2 km climb, 350 m of gain, at altitude. Steady pace, long stops.", kind: "experience", duration: "4h" },
          { time: "12:30", title: "Lunch at Dhankar", kind: "meal" },
          { time: "15:00", title: "The old fort-monastery", line: "The precarious one, on the spur above the confluence.", kind: "experience", duration: "1.5h" },
          { time: "18:00", title: "Kaza check-in", line: "Valley headquarters. Hot showers, a bakery, phone signal.", kind: "logistics" },
          { time: "20:00", title: "Dinner", kind: "meal" },
        ],
      },
      {
        day: 6,
        title: "The Pin valley",
        rows: [
          { time: "09:00", title: "The Pin Valley", line: "Across the Pin river to Mudh, the last village on the road.", kind: "experience", duration: "5h" },
          { time: "13:30", title: "Lunch in Mudh", kind: "meal" },
          { time: "16:00", title: "A walk up the Pin", line: "Flat, an hour, along the braided riverbed.", kind: "experience", duration: "1h" },
          { time: "19:30", title: "Dinner back in Kaza", kind: "meal" },
        ],
      },
      {
        day: 7,
        title: "Komic, Langza, Hikkim — 4,400 m",
        rows: [
          { time: "10:00", title: "Komic and Langza", line: "The monastery at Komic, the fossil beds at Langza, the post office at Hikkim.", kind: "experience", duration: "5h" },
          { time: "13:00", title: "Lunch in a homestay kitchen", line: "Thukpa and butter tea, at the family table.", kind: "meal" },
          { time: "19:00", title: "Dinner at Langza", line: "We stay up here for the night. Layers matter.", kind: "meal" },
          { time: "21:00", title: "An hour with the lights off", line: "Outside, no moon, no light pollution for 100 km.", kind: "experience", duration: "1h" },
        ],
      },
      {
        day: 8,
        title: "Key, and the last evening",
        rows: [
          { time: "09:00", title: "Chicham bridge and Kibber", line: "Asia's higher bridges, and the wildlife sanctuary village.", kind: "experience", duration: "3h" },
          { time: "13:00", title: "Lunch", kind: "meal" },
          { time: "17:30", title: "Key, at evening prayer", line: "The last session of the day, from the back of the hall.", kind: "experience", duration: "1.5h" },
          { time: "20:00", title: "The last table", line: "A long dinner in Kaza. Your Destination Card is handed over here.", kind: "experience", duration: "2h" },
        ],
      },
      {
        day: 9,
        title: "Down, and home",
        rows: [
          { time: "06:00", title: "The descent", line: "Kaza to Manali over Kunzum La, weather permitting; otherwise back via Kinnaur.", kind: "logistics", duration: "9h" },
          { time: "13:00", title: "Lunch on the road", kind: "meal" },
          { time: "19:00", title: "Return transit", line: "Overnight coach to Delhi, or Manali airport the next morning.", kind: "logistics" },
        ],
      },
    ],
    stay: {
      type: "Homestays and small guesthouses, twin share",
      name: "Village homestays (Sangla, Nako, Tabo, Kaza, Langza)",
      room: "Twin share; shared bathrooms at Nako and Langza",
      checkIn: "Day 1 · 10:00",
      checkOut: "Day 9 · 06:00",
      nights: 8,
    },
    food: {
      summary: "All meals included",
      detail: [
        "Breakfast and dinner every day, lunch on all travel days.",
        "Mostly Spitian and north Indian home cooking: thukpa, thenthuk, chhang if you want it, dal and rice.",
        "Vegetarian by default above Tabo — meat is genuinely hard to source and we would rather not pretend otherwise.",
        "Jain and allergy needs handled; tell us at booking.",
      ],
    },
    included: [
      "Return transit from your origin city",
      "8 nights, twin share",
      "All meals as listed",
      "All Experiences, permits and monastery donations",
      "Oxygen cylinder and pulse oximeter in every vehicle",
      "A One X Destiny Host throughout, trained in altitude first aid",
      "Your numbered Destination Card",
    ],
    excluded: ["Alcohol", ...STANDARD_EXCLUDED],
    departures: [
      {
        id: "spi-2027-06-12",
        start: "2027-06-12",
        end: "2027-06-20",
        origins: [
          { city: "delhi", pricePerPerson: 68900, singleSupplement: 14500, seatsTotal: 16, seatsAvailable: 16, minSeats: 10, status: "open", pickup: "Kashmere Gate ISBT" },
          { city: "mumbai", pricePerPerson: 76900, singleSupplement: 14500, seatsTotal: 16, seatsAvailable: 16, minSeats: 10, status: "open", pickup: "Mumbai T2, Departures" },
          { city: "bengaluru", pricePerPerson: 77900, singleSupplement: 14500, seatsTotal: 16, seatsAvailable: 16, minSeats: 10, status: "open", pickup: "Bengaluru T2, Departures" },
        ],
      },
      {
        id: "spi-2027-07-17",
        start: "2027-07-17",
        end: "2027-07-25",
        origins: [
          { city: "delhi", pricePerPerson: 68900, singleSupplement: 14500, seatsTotal: 16, seatsAvailable: 16, minSeats: 10, status: "open", pickup: "Kashmere Gate ISBT" },
          { city: "bengaluru", pricePerPerson: 77900, singleSupplement: 14500, seatsTotal: 16, seatsAvailable: 16, minSeats: 10, status: "open", pickup: "Bengaluru T2, Departures" },
        ],
      },
      {
        id: "spi-2027-09-04",
        start: "2027-09-04",
        end: "2027-09-12",
        origins: [
          { city: "delhi", pricePerPerson: 71900, singleSupplement: 14500, seatsTotal: 16, seatsAvailable: 16, minSeats: 10, status: "open", pickup: "Kashmere Gate ISBT" },
          { city: "hyderabad", pricePerPerson: 79900, singleSupplement: 14500, seatsTotal: 16, seatsAvailable: 16, minSeats: 10, status: "open", pickup: "Hyderabad RGIA, Departures" },
        ],
      },
    ],
    faqs: [
      { q: "Why is there no winter departure?", a: "The road into Spiti via Kinnaur is unreliable from late November, and the Kunzum La route is shut entirely. Winter Spiti is a genuinely different, much harder trip. We would rather not run it than run it badly." },
      { q: "How fit do I need to be?", a: "You need to be able to walk 4–5 km on a slope at altitude. The longest climb is 350 m of gain over 2 km, spread across four hours. No technical ground." },
      { q: "What about altitude sickness?", a: "The itinerary gains height in stages with two nights at each of the first two levels, which is the single biggest factor. Every vehicle carries oxygen and an oximeter, your Host is trained in altitude first aid, and Kaza has a hospital. If anyone needs to descend, we descend." },
      { q: "Will I have phone signal?", a: "Jio and BSNL work in Kaza and patchily in Tabo. Everywhere else, assume nothing. Tell people at home before you leave." },
      { q: "Can I join solo?", a: "Yes, and about half of this trip usually does. Choose “Pair me” to share a twin with another solo traveller of the same gender, or pay the single supplement." },
    ],
    seo: {
      title: "Spiti Valley group tour from Delhi, 9 days",
      description:
        "Nine days in Spiti Valley, gaining height slowly: Kinnaur, Nako, Tabo, Dhankar lake, the Pin valley, Langza and Key. Small groups, June to September dates.",
    },
    provisional: true,
  },

  {
    slug: "jaisalmer-desert-nights",
    type: "tour",
    destination: "jaisalmer",
    name: "Jaisalmer: Desert Nights",
    subline: "The living fort, and five nights of the Thar.",
    days: 6,
    nights: 5,
    pace: "Easy",
    groupSize: "12–20 travellers",
    bestFor: "First-timers to Rajasthan, couples, photographers",
    why: [
      "The standard Jaisalmer trip is two days long and spends one of them at a camel camp forty minutes from town with two hundred other people and a loudspeaker.",
      "This is the slower version. Three nights in a haveli inside the fort walls, two nights in the desert proper at Khuri and Sam, and the sightseeing arranged around first and last light — which in the Thar is the only light worth photographing.",
      "You also get the parts people miss: the Jain temple complex inside the fort at opening time, the stepwell at Amar Sagar, and the abandoned village at Kuldhara in the hour before sunset.",
    ],
    curatorNote:
      "Everyone comes for the dunes. The thing they remember is the fort at ten at night, when the day-trippers have gone and it is just a town again.",
    experiences: [
      { name: "The Fort at Opening", line: "The Jain temples inside the walls, before the first tour group.", when: "Day 02 · 07:00" },
      { name: "Havelis and Hairlines", line: "Patwon ki Haveli's stone screens, with someone who can read them.", when: "Day 02 · 16:30" },
      { name: "Kuldhara at Last Light", line: "The abandoned village, an hour before sunset.", when: "Day 03 · 17:00" },
      { name: "The Sam Dunes, Early", line: "On the dunes at 05:30, two hours before anyone else arrives.", when: "Day 04 · 05:30" },
      { name: "A Manganiyar Evening", line: "Desert musicians, by a fire, no microphone.", when: "Day 04 · 20:30" },
      { name: "Gadisar at Dawn", line: "The reservoir and its ghats, with the migratory birds.", when: "Day 05 · 06:30" },
    ],
    transit: {
      delhi: [
        { depart: "Day 0 · 17:25", from: "Delhi Safdarjung", arrive: "Day 1 · 11:45", to: "Jaisalmer", mode: "Overnight AC train (Jaisalmer Express)" },
      ],
      mumbai: [
        { depart: "Day 0 · 14:15", from: "Mumbai T2", arrive: "Day 0 · 17:30", to: "Jodhpur, then road", mode: "Flight, then private coach" },
      ],
      bengaluru: [
        { depart: "Day 0 · 06:00", from: "Bengaluru T2", arrive: "Day 0 · 11:30", to: "Jodhpur, then road", mode: "Flight, then private coach" },
      ],
      hyderabad: [
        { depart: "Day 0 · 07:40", from: "Hyderabad RGIA", arrive: "Day 0 · 12:10", to: "Jodhpur, then road", mode: "Flight, then private coach" },
      ],
    },
    assembly: "Day 1 · 12:30 · Haveli courtyard, inside the fort",
    itinerary: [
      {
        day: 1,
        title: "Inside the walls",
        rows: [
          { time: "12:30", title: "Assembly and check-in", line: "A haveli inside the fort. Bags up by hand — no vehicles in the lanes.", kind: "logistics" },
          { time: "13:30", title: "Lunch on the roof", kind: "meal" },
          { time: "15:00", title: "Afternoon free", line: "It is 40 degrees outside. Sleep.", kind: "free", duration: "3h" },
          { time: "18:30", title: "A first walk", line: "The ramparts at sunset, then the bastion above the main gate.", kind: "experience", duration: "1.5h" },
          { time: "20:30", title: "Dinner", kind: "meal" },
        ],
      },
      {
        day: 2,
        title: "The fort, properly",
        rows: [
          { time: "07:00", title: "The Fort at Opening", line: "Seven connected Jain temples, 12th–15th century, empty at this hour.", kind: "experience", duration: "2h" },
          { time: "09:30", title: "Breakfast", kind: "meal" },
          { time: "11:00", title: "Morning free", kind: "free" },
          { time: "16:30", title: "Havelis and Hairlines", line: "Patwon ki Haveli and the merchant quarter below the fort.", kind: "experience", duration: "2.5h" },
          { time: "20:00", title: "Dinner, then the lanes", line: "The fort after the buses leave is the point of staying inside it.", kind: "meal" },
        ],
      },
      {
        day: 3,
        title: "Out to Khuri",
        rows: [
          { time: "09:00", title: "Amar Sagar and the stepwell", kind: "experience", duration: "1.5h" },
          { time: "12:30", title: "Lunch, then drive to Khuri", kind: "meal" },
          { time: "17:00", title: "Kuldhara at Last Light", line: "The abandoned village, 1800s, on the way out.", kind: "experience", duration: "1.5h" },
          { time: "19:00", title: "Desert camp check-in", line: "Khuri. Canvas, proper beds, en-suite.", kind: "logistics" },
          { time: "20:30", title: "Dinner under canvas", kind: "meal" },
        ],
      },
      {
        day: 4,
        title: "Dunes, then music",
        rows: [
          { time: "05:30", title: "The Sam Dunes, Early", line: "Walked, not driven. Camels for those who want them.", kind: "experience", duration: "2.5h" },
          { time: "09:00", title: "Breakfast at camp", kind: "meal" },
          { time: "11:00", title: "The day free", line: "Shade, books, a nap. The desert is not for the afternoon.", kind: "free" },
          { time: "18:00", title: "Sunset on the ridge", kind: "experience", duration: "1h" },
          { time: "20:30", title: "A Manganiyar Evening", line: "Kamaicha, dholak, and nothing amplified.", kind: "experience", duration: "2h" },
        ],
      },
      {
        day: 5,
        title: "Back to town",
        rows: [
          { time: "06:30", title: "Gadisar at Dawn", line: "Back in Jaisalmer for the reservoir at first light.", kind: "experience", duration: "1.5h" },
          { time: "09:00", title: "Breakfast and check-in", line: "Back inside the fort for the last night.", kind: "logistics" },
          { time: "12:00", title: "The day free", kind: "free" },
          { time: "17:00", title: "Bada Bagh", line: "The royal cenotaphs on the ridge, at the hour they were built for.", kind: "experience", duration: "1.5h" },
          { time: "20:30", title: "The last table", line: "Dinner on the haveli roof. Your Destination Card is handed over here.", kind: "experience", duration: "2h" },
        ],
      },
      {
        day: 6,
        title: "Home",
        rows: [
          { time: "08:00", title: "Breakfast", kind: "meal" },
          { time: "10:30", title: "Check-out", kind: "logistics" },
          { time: "13:00", title: "Return transit", line: "Train to Delhi, or road to Jodhpur for flights.", kind: "logistics" },
        ],
      },
    ],
    stay: {
      type: "Heritage haveli inside the fort, and a desert camp",
      name: "Fort haveli (3 nights) · Khuri desert camp (2 nights)",
      room: "Twin share, en-suite throughout",
      checkIn: "Day 1 · 12:30",
      checkOut: "Day 6 · 10:30",
      nights: 5,
    },
    food: {
      summary: "All breakfasts and dinners, lunch on travel days",
      detail: [
        "Rajasthani and north Indian, cooked in the haveli kitchen and at camp.",
        "The last dinner is a long one on the roof.",
        "Vegetarian options at every meal; Jain food available with notice.",
      ],
    },
    included: [
      "Return transit from your origin city",
      "5 nights, twin share",
      "Meals as listed",
      "All Experiences, entries and the Manganiyar evening",
      "A One X Destiny Host throughout",
      "Your numbered Destination Card",
    ],
    excluded: ["Camel rides beyond the included hour", "Lunches on free days", ...STANDARD_EXCLUDED],
    departures: [
      {
        id: "jsm-2026-12-04",
        start: "2026-12-04",
        end: "2026-12-09",
        origins: [
          { city: "delhi", pricePerPerson: 44900, singleSupplement: 11000, seatsTotal: 20, seatsAvailable: 6, minSeats: 12, status: "confirmed", pickup: "Delhi Safdarjung, Platform 1" },
          { city: "mumbai", pricePerPerson: 51900, singleSupplement: 11000, seatsTotal: 20, seatsAvailable: 9, minSeats: 12, status: "confirmed", pickup: "Mumbai T2, Departures" },
          { city: "bengaluru", pricePerPerson: 53900, singleSupplement: 11000, seatsTotal: 20, seatsAvailable: 14, minSeats: 12, status: "open", pickup: "Bengaluru T2, Departures" },
        ],
      },
      {
        id: "jsm-2027-01-15",
        start: "2027-01-15",
        end: "2027-01-20",
        origins: [
          { city: "delhi", pricePerPerson: 44900, singleSupplement: 11000, seatsTotal: 20, seatsAvailable: 18, minSeats: 12, status: "open", pickup: "Delhi Safdarjung, Platform 1" },
          { city: "hyderabad", pricePerPerson: 52900, singleSupplement: 11000, seatsTotal: 20, seatsAvailable: 20, minSeats: 12, status: "open", pickup: "Hyderabad RGIA, Departures" },
          { city: "bengaluru", pricePerPerson: 53900, singleSupplement: 11000, seatsTotal: 20, seatsAvailable: 20, minSeats: 12, status: "open", pickup: "Bengaluru T2, Departures" },
        ],
      },
      {
        id: "jsm-2027-02-12",
        start: "2027-02-12",
        end: "2027-02-17",
        origins: [
          { city: "delhi", pricePerPerson: 46900, singleSupplement: 11000, seatsTotal: 20, seatsAvailable: 20, minSeats: 12, status: "open", pickup: "Delhi Safdarjung, Platform 1" },
          { city: "mumbai", pricePerPerson: 53900, singleSupplement: 11000, seatsTotal: 20, seatsAvailable: 20, minSeats: 12, status: "open", pickup: "Mumbai T2, Departures" },
        ],
      },
    ],
    faqs: [
      { q: "Is the desert camp the kind with a loudspeaker?", a: "No. It is a small camp at Khuri, away from the Sam cluster, with fewer than twenty tents. The music evening is acoustic and it finishes by half past ten." },
      { q: "Can I stay in the fort if I have mobility issues?", a: "Partly. The lanes inside the fort are stepped and vehicles cannot enter, so bags are carried in by hand. Tell us at booking and we will put you in a ground-floor room below the fort instead, at the same price." },
      { q: "How hot does it get?", a: "December to February is the reason we only run it then: 22–27 degrees by day, 6–10 at night. Bring a real jacket for the desert nights." },
      { q: "Do we ride camels?", a: "One hour is included on Day 4 if you want it, at the dunes. Nobody is required to, and nothing in the itinerary depends on it." },
    ],
    seo: {
      title: "Jaisalmer tour with desert camp, 6 days",
      description:
        "Six days in Jaisalmer: three nights in a haveli inside the fort, two at a desert camp near Khuri, and the Sam dunes at dawn. Small groups, December to February.",
    },
    provisional: true,
  },

  {
    slug: "varanasi-river-and-ritual",
    type: "tour",
    destination: "varanasi",
    name: "Varanasi: River and Ritual",
    subline: "Five mornings on the ghats, with someone who knows them.",
    days: 6,
    nights: 5,
    pace: "Moderate",
    groupSize: "10–16 travellers",
    bestFor: "Second-time travellers to India, photographers, the curious",
    why: [
      "Varanasi is the hardest city in India to visit casually. Arrive without a guide and you get touts, confusion and a boat ride at the wrong hour. Arrive with the right person and it becomes the most absorbing week you will spend anywhere.",
      "We put you on the water at first light on four of the five mornings, because that is when the ghats do what they are famous for. The afternoons are deliberately empty — the city is exhausting and the heat is real.",
      "We also take the ritual seriously. There is a protocol at Manikarnika, and our Host will tell you what it is: where to stand, when not to photograph, and why.",
    ],
    curatorNote:
      "Do the Sanskrit chanting morning on Day 4 even if it sounds like the least likely thing on the list. People come off that roof quiet.",
    experiences: [
      { name: "First Light on the Water", line: "A rowboat from Assi to Manikarnika as the city wakes.", when: "Day 02 · 05:15" },
      { name: "The Lanes behind Dashashwamedh", line: "The old city on foot: akharas, silk looms, a kachori breakfast.", when: "Day 02 · 09:00" },
      { name: "Sarnath, in the afternoon", line: "Where the Buddha gave the first sermon, and the museum's lion capital.", when: "Day 03 · 15:30" },
      { name: "Subah-e-Banaras", line: "The dawn chanting and classical music on Assi ghat.", when: "Day 04 · 05:30" },
      { name: "A Weaver's Workshop", line: "Hand-loom Banarasi brocade, and how to tell it from the powerloom kind.", when: "Day 04 · 11:00" },
      { name: "Ganga Aarti, from the river", line: "The evening ceremony watched from a boat, not the crush on the steps.", when: "Day 05 · 18:15" },
    ],
    transit: {
      delhi: [
        { depart: "Day 0 · 20:10", from: "New Delhi Station", arrive: "Day 1 · 09:45", to: "Varanasi Junction", mode: "Overnight AC train (Shiv Ganga Express)" },
      ],
      kolkata: [
        { depart: "Day 0 · 19:50", from: "Howrah", arrive: "Day 1 · 08:30", to: "Varanasi Junction", mode: "Overnight AC train" },
      ],
      mumbai: [
        { depart: "Day 0 · 08:30", from: "Mumbai T2", arrive: "Day 0 · 10:50", to: "Varanasi", mode: "Flight" },
      ],
      bengaluru: [
        { depart: "Day 0 · 07:15", from: "Bengaluru T2", arrive: "Day 0 · 10:05", to: "Varanasi", mode: "Flight" },
      ],
    },
    assembly: "Day 1 · 11:00 · Riverfront hotel, Assi ghat",
    itinerary: [
      {
        day: 1,
        title: "Arrive, and sit still",
        rows: [
          { time: "11:00", title: "Assembly and check-in", line: "River-facing rooms at Assi. Briefing, including the protocol at the burning ghats.", kind: "logistics" },
          { time: "13:00", title: "Lunch", kind: "meal" },
          { time: "15:00", title: "Afternoon free", kind: "free", duration: "3h" },
          { time: "18:00", title: "Assi ghat at dusk", line: "Ten minutes' walk. Just to sit and watch the first evening.", kind: "experience", duration: "1h" },
          { time: "20:00", title: "Dinner", kind: "meal" },
        ],
      },
      {
        day: 2,
        title: "The river, then the lanes",
        rows: [
          { time: "05:15", title: "First Light on the Water", line: "Rowed, not motorised. Assi to Manikarnika and back.", kind: "experience", duration: "2.5h" },
          { time: "09:00", title: "The Lanes behind Dashashwamedh", line: "Breakfast on the walk: kachori sabzi, then a lassi at a 70-year-old shop.", kind: "experience", duration: "3h" },
          { time: "13:00", title: "Back for lunch and rest", kind: "meal" },
          { time: "19:00", title: "Dinner", kind: "meal" },
        ],
      },
      {
        day: 3,
        title: "Sarnath",
        rows: [
          { time: "08:00", title: "Breakfast", kind: "meal" },
          { time: "09:30", title: "Morning free", kind: "free" },
          { time: "15:30", title: "Sarnath, in the afternoon", line: "The Dhamek stupa, the Mulagandha Kuti Vihara, and the museum.", kind: "experience", duration: "3.5h" },
          { time: "20:00", title: "Dinner", kind: "meal" },
        ],
      },
      {
        day: 4,
        title: "Chanting, and silk",
        rows: [
          { time: "05:30", title: "Subah-e-Banaras", line: "Vedic chanting and a classical set on the ghat, at sunrise.", kind: "experience", duration: "2h" },
          { time: "08:30", title: "Breakfast", kind: "meal" },
          { time: "11:00", title: "A Weaver's Workshop", line: "A working hand-loom family in Madanpura.", kind: "experience", duration: "2h" },
          { time: "14:00", title: "Lunch, then free", kind: "meal" },
          { time: "20:00", title: "Dinner", kind: "meal" },
        ],
      },
      {
        day: 5,
        title: "The last evening",
        rows: [
          { time: "06:00", title: "The quiet ghats", line: "South of Assi on foot, where almost nobody goes.", kind: "experience", duration: "2h" },
          { time: "09:00", title: "Breakfast, then free", kind: "meal" },
          { time: "18:15", title: "Ganga Aarti, from the river", line: "Boats tie up in a row. You see it properly and nobody pushes.", kind: "experience", duration: "1.5h" },
          { time: "20:30", title: "The last table", line: "Dinner on the terrace. Your Destination Card is handed over here.", kind: "experience", duration: "2h" },
        ],
      },
      {
        day: 6,
        title: "Home",
        rows: [
          { time: "08:00", title: "Breakfast", kind: "meal" },
          { time: "11:00", title: "Check-out", kind: "logistics" },
          { time: "14:00", title: "Return transit", line: "Afternoon flights, or the evening train.", kind: "logistics" },
        ],
      },
    ],
    stay: {
      type: "River-facing heritage hotel at Assi ghat",
      name: "Assi ghat riverfront hotel",
      room: "Twin share, en-suite, river view",
      checkIn: "Day 1 · 11:00",
      checkOut: "Day 6 · 11:00",
      nights: 5,
    },
    food: {
      summary: "All breakfasts and dinners",
      detail: [
        "Breakfast at the hotel except Day 2, which is eaten standing up in the lanes.",
        "Dinners are vegetarian — Varanasi's best food is, and the old city is largely meat-free.",
        "No alcohol is served at the hotel or in the old city. This is not a dry trip, but it is a dry neighbourhood.",
      ],
    },
    included: [
      "Return transit from your origin city",
      "5 nights, twin share, river-facing",
      "Meals as listed",
      "All Experiences, boats, entries and guides",
      "A One X Destiny Host throughout",
      "Your numbered Destination Card",
    ],
    excluded: ["Lunches", "Alcohol", ...STANDARD_EXCLUDED],
    departures: [
      {
        id: "vns-2026-11-20",
        start: "2026-11-20",
        end: "2026-11-25",
        origins: [
          { city: "delhi", pricePerPerson: 38900, singleSupplement: 9500, seatsTotal: 16, seatsAvailable: 3, minSeats: 10, status: "confirmed", pickup: "New Delhi Station, Platform 1" },
          { city: "kolkata", pricePerPerson: 37900, singleSupplement: 9500, seatsTotal: 16, seatsAvailable: 7, minSeats: 10, status: "confirmed", pickup: "Howrah, Platform 9" },
          { city: "mumbai", pricePerPerson: 45900, singleSupplement: 9500, seatsTotal: 16, seatsAvailable: 11, minSeats: 10, status: "open", pickup: "Mumbai T2, Departures" },
        ],
      },
      {
        id: "vns-2026-12-18",
        start: "2026-12-18",
        end: "2026-12-23",
        origins: [
          { city: "delhi", pricePerPerson: 38900, singleSupplement: 9500, seatsTotal: 16, seatsAvailable: 14, minSeats: 10, status: "open", pickup: "New Delhi Station, Platform 1" },
          { city: "bengaluru", pricePerPerson: 46900, singleSupplement: 9500, seatsTotal: 16, seatsAvailable: 16, minSeats: 10, status: "open", pickup: "Bengaluru T2, Departures" },
        ],
      },
      {
        id: "vns-2027-02-05",
        start: "2027-02-05",
        end: "2027-02-10",
        origins: [
          { city: "delhi", pricePerPerson: 39900, singleSupplement: 9500, seatsTotal: 16, seatsAvailable: 16, minSeats: 10, status: "open", pickup: "New Delhi Station, Platform 1" },
          { city: "kolkata", pricePerPerson: 38900, singleSupplement: 9500, seatsTotal: 16, seatsAvailable: 16, minSeats: 10, status: "open", pickup: "Howrah, Platform 9" },
        ],
      },
    ],
    faqs: [
      { q: "Is it upsetting?", a: "It can be. Cremations happen in the open at two of the ghats and you will pass them. Your Host explains the protocol before you go anywhere near: no photography, where to stand, and that it is entirely fine to say you would rather walk a different way." },
      { q: "How much walking?", a: "4–6 km on most days, on uneven stone steps and in narrow lanes. Early mornings only; afternoons are free." },
      { q: "Is it safe for solo women travellers?", a: "On this trip you are with a Host and a group from 05:15 onwards and the hotel is on a quiet stretch at Assi. Several of our team are women who travel here alone. The old city at night is best walked with someone, which is true of most people's experience of it." },
      { q: "Why so many 5 a.m. starts?", a: "Because the ghats between 05:15 and 08:00 are the entire reason to come. You can sleep in the afternoon; the river will not wait." },
    ],
    seo: {
      title: "Varanasi tour package, 6 days with Sarnath",
      description:
        "Six days in Varanasi: dawn boats on the Ganga, the aarti seen from the river, the old lanes, Sarnath and a Banarasi weaver. River-facing rooms.",
    },
    provisional: true,
  },

  {
    slug: "rann-salt-and-craft",
    type: "tour",
    destination: "kutch",
    name: "Kutch: Salt and Craft",
    subline: "The white desert, and the villages that make everything.",
    days: 6,
    nights: 5,
    pace: "Easy",
    groupSize: "10–18 travellers",
    bestFor: "Design people, textile collectors, slow travellers",
    why: [
      "Kutch is two trips in one. There is the Great Rann — a flat white salt crust with nothing on it, which is unlike any other landscape in India. And there are the craft villages on its southern rim, where some of the best textile work in the world is still made in courtyards by families who have done it for nine generations.",
      "Doing either badly is easy. The Rann is usually sold as a two-hour photo stop with a camel cart, and the craft villages as a shopping circuit with a commission attached.",
      "We go to the salt twice — once at last light, once before dawn — and we visit five workshops as guests, with introductions, where the person who made the thing explains how. Nothing you buy carries our markup.",
    ],
    curatorNote:
      "Ajrakhpur on Day 3 is the one. Watching a sixteen-stage resist print being registered by hand, by eye, reorganises how you think about printed cloth.",
    experiences: [
      { name: "The Salt at Last Light", line: "Dhordo, walked out onto the crust as the sun goes.", when: "Day 02 · 17:30" },
      { name: "Ajrakh, Sixteen Stages", line: "A block-printing family at Ajrakhpur, mid-process.", when: "Day 03 · 10:00" },
      { name: "Bhuj's Bell-Metal Lane", line: "Copper bells tuned by hammer, no two alike.", when: "Day 03 · 16:00" },
      { name: "Bandhani and Rogan", line: "Tie-dye at Bhujodi, and the Khatri family's rogan painting at Nirona.", when: "Day 04 · 10:00" },
      { name: "Kala Dungar", line: "The highest point in Kutch, looking out over the whole Rann.", when: "Day 04 · 17:00" },
      { name: "The Salt Before Dawn", line: "Back on the crust at 05:30. Different planet.", when: "Day 05 · 05:30" },
    ],
    transit: {
      mumbai: [
        { depart: "Day 0 · 21:00", from: "Bandra Terminus", arrive: "Day 1 · 09:30", to: "Bhuj", mode: "Overnight AC train (Kutch Express)" },
      ],
      delhi: [
        { depart: "Day 0 · 06:40", from: "Delhi T3", arrive: "Day 0 · 08:35", to: "Bhuj via Ahmedabad", mode: "Flight, then private coach" },
      ],
      bengaluru: [
        { depart: "Day 0 · 07:50", from: "Bengaluru T2", arrive: "Day 0 · 10:10", to: "Ahmedabad, then road", mode: "Flight, then private coach" },
      ],
      hyderabad: [
        { depart: "Day 0 · 09:20", from: "Hyderabad RGIA", arrive: "Day 0 · 11:05", to: "Ahmedabad, then road", mode: "Flight, then private coach" },
      ],
    },
    assembly: "Day 1 · 10:30 · Bhuj, hotel courtyard",
    itinerary: [
      {
        day: 1,
        title: "Bhuj",
        rows: [
          { time: "10:30", title: "Assembly and check-in", kind: "logistics" },
          { time: "12:30", title: "Lunch", kind: "meal" },
          { time: "16:00", title: "Aina Mahal and the old town", line: "The 18th-century mirror palace, and what the 2001 earthquake did.", kind: "experience", duration: "2h" },
          { time: "20:00", title: "Dinner", kind: "meal" },
        ],
      },
      {
        day: 2,
        title: "Out to the Rann",
        rows: [
          { time: "09:30", title: "Drive to Dhordo", line: "Two hours north, across the flat.", kind: "logistics", duration: "2h" },
          { time: "12:30", title: "Lunch and check-in", line: "A bhunga — the round, thatched, earthquake-proof Kutchi house.", kind: "meal" },
          { time: "15:00", title: "Afternoon free", kind: "free" },
          { time: "17:30", title: "The Salt at Last Light", line: "Out onto the crust on foot. Bring sunglasses — the glare is extreme.", kind: "experience", duration: "2h" },
          { time: "20:30", title: "Dinner at the bhungas", kind: "meal" },
        ],
      },
      {
        day: 3,
        title: "Print and metal",
        rows: [
          { time: "10:00", title: "Ajrakh, Sixteen Stages", line: "Resist printing with natural dyes, at the family's own courtyard.", kind: "experience", duration: "2.5h" },
          { time: "13:00", title: "Lunch in Bhuj", kind: "meal" },
          { time: "16:00", title: "Bhuj's Bell-Metal Lane", line: "The Luhar workshops. Each bell tuned by ear.", kind: "experience", duration: "1.5h" },
          { time: "20:00", title: "Dinner", kind: "meal" },
        ],
      },
      {
        day: 4,
        title: "Bandhani, rogan, and the ridge",
        rows: [
          { time: "10:00", title: "Bandhani and Rogan", line: "Bhujodi weaving and tie-dye, then Nirona for rogan painting.", kind: "experience", duration: "4h" },
          { time: "14:00", title: "Lunch on the road", kind: "meal" },
          { time: "17:00", title: "Kala Dungar", line: "The view north over the Rann into the haze.", kind: "experience", duration: "1.5h" },
          { time: "20:30", title: "Dinner", kind: "meal" },
        ],
      },
      {
        day: 5,
        title: "Salt before dawn",
        rows: [
          { time: "05:30", title: "The Salt Before Dawn", line: "The crust at first light, with no one else on it.", kind: "experience", duration: "2h" },
          { time: "09:00", title: "Breakfast", kind: "meal" },
          { time: "11:00", title: "The day free", line: "Or a last workshop visit, if you want one.", kind: "free" },
          { time: "20:00", title: "The last table", line: "Dinner at the bhungas. Your Destination Card is handed over here.", kind: "experience", duration: "2h" },
        ],
      },
      {
        day: 6,
        title: "Home",
        rows: [
          { time: "08:00", title: "Breakfast", kind: "meal" },
          { time: "10:00", title: "Drive to Bhuj", kind: "logistics", duration: "2h" },
          { time: "14:00", title: "Return transit", line: "Afternoon train, or road to Ahmedabad for flights.", kind: "logistics" },
        ],
      },
    ],
    stay: {
      type: "Heritage hotel in Bhuj, and bhungas at the Rann's edge",
      name: "Bhuj hotel (2 nights) · Dhordo bhungas (3 nights)",
      room: "Twin share, en-suite throughout",
      checkIn: "Day 1 · 10:30",
      checkOut: "Day 6 · 10:00",
      nights: 5,
    },
    food: {
      summary: "All meals included",
      detail: [
        "Kutchi and Gujarati, almost entirely vegetarian, which is how the region eats.",
        "Bajra rotla, kadhi, and the sweet-savoury balance that surprises people on day one.",
        "Jain food is straightforward here. Tell us at booking.",
      ],
    },
    included: [
      "Return transit from your origin city",
      "5 nights, twin share",
      "All meals",
      "All Experiences and workshop visits, arranged as guest introductions",
      "A One X Destiny Host throughout",
      "Your numbered Destination Card",
    ],
    excluded: ["Anything you buy at the workshops", ...STANDARD_EXCLUDED],
    departures: [
      {
        id: "knd-2026-12-11",
        start: "2026-12-11",
        end: "2026-12-16",
        origins: [
          { city: "mumbai", pricePerPerson: 41900, singleSupplement: 10500, seatsTotal: 18, seatsAvailable: 5, minSeats: 10, status: "confirmed", pickup: "Bandra Terminus, Platform 2" },
          { city: "delhi", pricePerPerson: 48900, singleSupplement: 10500, seatsTotal: 18, seatsAvailable: 12, minSeats: 10, status: "open", pickup: "Delhi T3, Departures" },
          { city: "bengaluru", pricePerPerson: 49900, singleSupplement: 10500, seatsTotal: 18, seatsAvailable: 15, minSeats: 10, status: "open", pickup: "Bengaluru T2, Departures" },
        ],
      },
      {
        id: "knd-2027-01-08",
        start: "2027-01-08",
        end: "2027-01-13",
        origins: [
          { city: "mumbai", pricePerPerson: 41900, singleSupplement: 10500, seatsTotal: 18, seatsAvailable: 16, minSeats: 10, status: "open", pickup: "Bandra Terminus, Platform 2" },
          { city: "hyderabad", pricePerPerson: 48900, singleSupplement: 10500, seatsTotal: 18, seatsAvailable: 18, minSeats: 10, status: "open", pickup: "Hyderabad RGIA, Departures" },
        ],
      },
      {
        id: "knd-2027-02-19",
        start: "2027-02-19",
        end: "2027-02-24",
        origins: [
          { city: "mumbai", pricePerPerson: 42900, singleSupplement: 10500, seatsTotal: 18, seatsAvailable: 18, minSeats: 10, status: "open", pickup: "Bandra Terminus, Platform 2" },
          { city: "delhi", pricePerPerson: 49900, singleSupplement: 10500, seatsTotal: 18, seatsAvailable: 18, minSeats: 10, status: "open", pickup: "Delhi T3, Departures" },
        ],
      },
    ],
    faqs: [
      { q: "Will the Rann be white when I go?", a: "From November to February, yes — the monsoon water has evaporated and the salt crust is firm enough to walk on. By April it starts to break up, and from June it is under water. That is why we only run it in winter." },
      { q: "Do we see it by moonlight?", a: "We schedule the Rann nights for the brightest part of the lunar month wherever the date allows, and your Host will tell you what to expect for your departure. We would rather under-promise this than sell you a full moon we cannot guarantee." },
      { q: "Is this a shopping trip?", a: "No, but you will want to buy things, and you can. We take no commission from any workshop and we do not mark up anything you buy. You deal directly with the maker." },
      { q: "Is it cold?", a: "The days are 24–28 degrees. The nights at the Rann's edge drop to 8–12 and there is wind with nothing to stop it. Bring a proper jacket." },
    ],
    seo: {
      title: "Rann of Kutch tour from Mumbai, 6 days",
      description:
        "Six days in Kutch in the Rann Utsav season: the white Rann at sunset and before dawn, Kala Dungar, and Ajrakh, bandhani and rogan workshops near Bhuj.",
    },
    provisional: true,
  },

  /* ───────────────────────────── VACATIONS ───────────────────────────── */
  {
    slug: "udaipur-lake-house",
    type: "vacation",
    destination: "udaipur",
    name: "Udaipur: The Lake House",
    subline: "Five nights on Pichola, with almost nothing scheduled.",
    days: 6,
    nights: 5,
    pace: "Easy",
    groupSize: "Your own party, 2–6",
    bestFor: "Couples, anniversaries, anyone who needs to stop",
    why: [
      "This is not a tour. There is no group, no coach and no Host walking you around. You get a lake-facing suite in a restored haveli on the quieter, eastern side of Pichola, and five days in which the only fixed points are the ones you choose.",
      "What we have done is the arranging. A private boat at the hour the light is good. A cook who will do a Mewari dinner on the terrace if you want one, and will leave you alone if you don't. A car and a driver on call. Entries and a guide for the City Palace, bookable the day before rather than months ahead.",
      "You make your own way to Udaipur. The itinerary starts at check-in.",
    ],
    curatorNote:
      "Take the 06:30 boat on the first morning, not a later one. The lake is glass, the city is asleep, and the ghats are being swept. You will book it again for the second morning.",
    experiences: [
      { name: "The Early Boat", line: "A private rowboat on Pichola at 06:30. Yours, whenever you want it.", when: "On request · any morning" },
      { name: "The City Palace, with a guide", line: "Booked for opening time, before the queues.", when: "On request · any day" },
      { name: "A Mewari Table", line: "The haveli cook does a full Mewari dinner on your terrace.", when: "On request · any evening" },
      { name: "The Aravalli Drive", line: "Car and driver to Kumbhalgarh fort and the Ranakpur temples.", when: "On request · full day" },
      { name: "Shilpgram, briefly", line: "The crafts village west of town, worth two hours and no more.", when: "On request · any afternoon" },
      { name: "Monsoon Palace at sunset", line: "The hilltop ruin above the city, timed for last light.", when: "On request · any evening" },
    ],
    transit: null,
    assembly: "Day 1 · from 14:00 · Haveli jetty, east Pichola",
    itinerary: [
      {
        day: 1,
        title: "Check-in",
        rows: [
          { time: "14:00", title: "Arrival and check-in", line: "Met at the airport or station; the last hundred metres are by boat.", kind: "logistics" },
          { time: "16:00", title: "Tea on the terrace", line: "Your host runs through what can be arranged, and when the light is best.", kind: "experience", duration: "45m" },
          { time: "20:00", title: "Dinner at the haveli", kind: "meal" },
        ],
      },
      {
        day: 2,
        title: "The lake",
        rows: [
          { time: "06:30", title: "The Early Boat", line: "Pichola before the city is up. Optional, and unmissable.", kind: "experience", duration: "1.5h" },
          { time: "09:00", title: "Breakfast", kind: "meal" },
          { time: "11:00", title: "Yours", line: "Nothing is scheduled on any day of this trip.", kind: "free" },
        ],
      },
      {
        day: 3,
        title: "The city, if you want it",
        rows: [
          { time: "09:30", title: "The City Palace, with a guide", line: "Two hours, at opening. Arranged the day before.", kind: "experience", duration: "2h" },
          { time: "13:00", title: "Lunch in town", kind: "free" },
          { time: "18:30", title: "Monsoon Palace at sunset", line: "Car and driver. Thirty minutes up the hill.", kind: "experience", duration: "2h" },
        ],
      },
      {
        day: 4,
        title: "Out, or not",
        rows: [
          { time: "08:30", title: "The Aravalli Drive", line: "Kumbhalgarh and Ranakpur, a full day with a driver. Or stay in.", kind: "experience", duration: "9h" },
          { time: "20:30", title: "A Mewari Table", line: "On your terrace, if you ordered it that morning.", kind: "meal" },
        ],
      },
      {
        day: 5,
        title: "The last full day",
        rows: [
          { time: "06:30", title: "The Early Boat, again", line: "Most people do.", kind: "experience", duration: "1.5h" },
          { time: "11:00", title: "Yours", kind: "free" },
          { time: "20:00", title: "The last table", line: "Dinner on the terrace. Your Destination Card is left with the bill.", kind: "experience", duration: "2h" },
        ],
      },
      {
        day: 6,
        title: "Out",
        rows: [
          { time: "09:00", title: "Breakfast", kind: "meal" },
          { time: "12:00", title: "Check-out", line: "Late check-out to 16:00 on request, subject to the next booking.", kind: "logistics" },
        ],
      },
    ],
    stay: {
      type: "Lake-facing suite in a restored haveli, east Pichola",
      name: "East Pichola haveli",
      room: "Lake-facing suite, en-suite, private terrace",
      checkIn: "Day 1 · 14:00",
      checkOut: "Day 6 · 12:00",
      nights: 5,
    },
    food: {
      summary: "Breakfast daily; other meals on request",
      detail: [
        "Breakfast on the terrace every morning, included.",
        "The haveli kitchen will do lunch or dinner on a few hours' notice, charged as you go.",
        "The Mewari table on Day 4 is included once per stay.",
      ],
    },
    included: [
      "5 nights in a lake-facing suite",
      "Breakfast daily, and one Mewari dinner",
      "Airport or station transfer both ways",
      "Private boat on Pichola, twice",
      "Car and driver, eight hours a day, on call",
      "Guide and entries for the City Palace",
      "Your numbered Destination Card",
    ],
    excluded: ["Flights or trains to Udaipur", "Meals other than those listed", ...STANDARD_EXCLUDED],
    departures: [
      {
        id: "udr-2026-11-16",
        start: "2026-11-16",
        end: "2026-11-21",
        origins: [
          { city: "delhi", pricePerPerson: 58900, singleSupplement: 0, seatsTotal: 4, seatsAvailable: 2, minSeats: 1, status: "open", pickup: "Make your own way — met on arrival" },
        ],
      },
      {
        id: "udr-2026-12-21",
        start: "2026-12-21",
        end: "2026-12-26",
        origins: [
          { city: "delhi", pricePerPerson: 74900, singleSupplement: 0, seatsTotal: 4, seatsAvailable: 1, minSeats: 1, status: "open", pickup: "Make your own way — met on arrival" },
        ],
      },
      {
        id: "udr-2027-01-25",
        start: "2027-01-25",
        end: "2027-01-30",
        origins: [
          { city: "delhi", pricePerPerson: 58900, singleSupplement: 0, seatsTotal: 4, seatsAvailable: 4, minSeats: 1, status: "open", pickup: "Make your own way — met on arrival" },
        ],
      },
      {
        id: "udr-2027-02-22",
        start: "2027-02-22",
        end: "2027-02-27",
        origins: [
          { city: "delhi", pricePerPerson: 61900, singleSupplement: 0, seatsTotal: 4, seatsAvailable: 4, minSeats: 1, status: "open", pickup: "Make your own way — met on arrival" },
        ],
      },
    ],
    faqs: [
      { q: "Is the price per person or per suite?", a: "Per person, twin share, for the whole five nights. A third or fourth guest in the suite is charged at 60 per cent. There is no single supplement — a solo guest pays the per-person rate." },
      { q: "Why is December so much more?", a: "Because Udaipur between Christmas and New Year costs us roughly a third more for the same room. We pass it on rather than averaging it across the year." },
      { q: "Is there a Host?", a: "Not walking around with you, no. The haveli manager is your point of contact and can arrange anything on the Experiences list, usually with a few hours' notice." },
      { q: "Can you book our flights?", a: "No. Vacations are stay-led and you make your own way, which is also why they cost less than the equivalent Tour. We will tell you which arrival times work best." },
    ],
    seo: {
      title: "Udaipur lake-view stay, 6 days on Pichola",
      description:
        "Five nights in a lake-facing suite on Lake Pichola, Udaipur: a private boat, a car and driver on call, a City Palace guide and a Mewari dinner. For 2 to 6.",
    },
    provisional: true,
  },

  {
    slug: "meghalaya-cloud-forest",
    type: "vacation",
    destination: "meghalaya",
    name: "Meghalaya: Cloud Forest",
    subline: "Eight nights in the Khasi hills, walking.",
    days: 9,
    nights: 8,
    pace: "Active",
    groupSize: "Your own party, 2–6",
    bestFor: "Walkers, birders, people who want rain",
    why: [
      "Sohra and the gorges below it take more rain than nearly anywhere on earth, and the result is a landscape that behaves like nowhere else in India: waterfalls that fall a quarter of a kilometre, caves with rivers in them, and bridges the Khasi have grown from living ficus roots rather than built.",
      "This is a stay-led trip across three bases — Shillong, Sohra, and a homestay in the Mawlynnong–Riwai cluster — with a car and driver throughout and walks arranged with Khasi guides from the villages that maintain the paths.",
      "The walking is the point. The double-decker root bridge at Nongriat is 3,500 steps down and 3,500 back up, and it is worth every one of them.",
    ],
    curatorNote:
      "Stay the night at Nongriat rather than doing it as a day trip. The gorge in the early morning, before the day visitors come down, is the best hour of the whole trip.",
    experiences: [
      { name: "Nongriat, and the night there", line: "3,500 steps down to the double-decker root bridge. Sleep at the bottom.", when: "Day 04 · 08:00" },
      { name: "Mawsmai and the caves", line: "Limestone caves and the Sohra plateau's edge.", when: "Day 03 · 11:00" },
      { name: "Nohkalikai", line: "A 340-metre single drop, best in the hour the cloud lifts.", when: "Day 03 · 16:00" },
      { name: "Mawlynnong and Riwai", line: "The famously clean village, and the Riwai root bridge in the forest behind it.", when: "Day 06 · 09:00" },
      { name: "Dawki and the Umngot", line: "The clear river at the Bangladesh border, in a wooden boat.", when: "Day 07 · 08:00" },
      { name: "Laitlum", line: "The canyon edge above the Shillong plateau, at sunrise.", when: "Day 08 · 05:30" },
    ],
    transit: null,
    assembly: "Day 1 · from 13:00 · Shillong, Laitumkhrah",
    itinerary: [
      {
        day: 1,
        title: "Shillong",
        rows: [
          { time: "13:00", title: "Arrival and check-in", line: "Met at Guwahati airport; three hours by road up to Shillong.", kind: "logistics", duration: "3h" },
          { time: "17:00", title: "Police Bazar and Ward's Lake", line: "An easy first evening on foot.", kind: "experience", duration: "2h" },
          { time: "20:00", title: "Dinner", kind: "meal" },
        ],
      },
      {
        day: 2,
        title: "Into Sohra",
        rows: [
          { time: "09:30", title: "The road to Sohra", line: "Two hours, with the plateau opening up on the right.", kind: "logistics", duration: "2h" },
          { time: "12:30", title: "Check-in and lunch", kind: "meal" },
          { time: "15:30", title: "Thangkharang and the Khoh Ramhah", line: "The plateau's southern rim, looking into Bangladesh.", kind: "experience", duration: "2.5h" },
          { time: "19:30", title: "Dinner", kind: "meal" },
        ],
      },
      {
        day: 3,
        title: "Caves and water",
        rows: [
          { time: "11:00", title: "Mawsmai and the caves", kind: "experience", duration: "2h" },
          { time: "13:30", title: "Lunch", kind: "meal" },
          { time: "16:00", title: "Nohkalikai", line: "We go late, when the cloud usually lifts off the fall.", kind: "experience", duration: "1.5h" },
          { time: "19:30", title: "Dinner, and an early night", line: "Tomorrow is the big one.", kind: "meal" },
        ],
      },
      {
        day: 4,
        title: "Down to Nongriat",
        rows: [
          { time: "08:00", title: "Nongriat, and the night there", line: "Tyrna trailhead, then 3,500 steps down. Four hours with stops.", kind: "experience", duration: "4h" },
          { time: "13:00", title: "Lunch at the guesthouse", kind: "meal" },
          { time: "15:00", title: "The double-decker, and Rainbow Falls", line: "An hour further up the gorge if you have the legs.", kind: "experience", duration: "3h" },
          { time: "19:00", title: "Dinner in the gorge", line: "Basic room, shared bathroom, no phone signal. Worth it.", kind: "meal" },
        ],
      },
      {
        day: 5,
        title: "Up, and rest",
        rows: [
          { time: "06:00", title: "The bridge, alone", line: "Before the day visitors arrive. This is the hour.", kind: "experience", duration: "1.5h" },
          { time: "09:00", title: "The climb out", line: "3,500 steps up. Slower than down. Take four hours.", kind: "experience", duration: "4h" },
          { time: "14:00", title: "Back to Sohra, and nothing", kind: "free" },
          { time: "20:00", title: "Dinner", kind: "meal" },
        ],
      },
      {
        day: 6,
        title: "East to Mawlynnong",
        rows: [
          { time: "09:00", title: "Mawlynnong and Riwai", line: "Three hours east. Check into a village homestay.", kind: "experience", duration: "4h" },
          { time: "16:00", title: "The Riwai root bridge", line: "Ten minutes' walk, and usually empty late in the day.", kind: "experience", duration: "1.5h" },
          { time: "19:30", title: "Dinner with the family", kind: "meal" },
        ],
      },
      {
        day: 7,
        title: "The clear river",
        rows: [
          { time: "08:00", title: "Dawki and the Umngot", line: "Early, before the boats fill up. The water is genuinely transparent.", kind: "experience", duration: "3h" },
          { time: "13:00", title: "Lunch, then back to Shillong", kind: "logistics", duration: "3h" },
          { time: "20:00", title: "Dinner", kind: "meal" },
        ],
      },
      {
        day: 8,
        title: "The canyon edge",
        rows: [
          { time: "05:30", title: "Laitlum", line: "Sunrise at the canyon. Forty minutes out of town.", kind: "experience", duration: "2.5h" },
          { time: "09:30", title: "Breakfast, then free", kind: "meal" },
          { time: "20:00", title: "The last table", line: "Dinner in Shillong. Your Destination Card is handed over here.", kind: "experience", duration: "2h" },
        ],
      },
      {
        day: 9,
        title: "Out",
        rows: [
          { time: "08:00", title: "Breakfast and check-out", kind: "logistics" },
          { time: "09:30", title: "Transfer to Guwahati", line: "Three and a half hours. Afternoon flights onward.", kind: "logistics", duration: "3.5h" },
        ],
      },
    ],
    stay: {
      type: "Guesthouses, a gorge-bottom lodge and a village homestay",
      name: "Shillong (3) · Sohra (3) · Nongriat (1) · Mawlynnong (1)",
      room: "Twin share, en-suite except Nongriat, which is shared",
      checkIn: "Day 1 · 13:00",
      checkOut: "Day 9 · 08:00",
      nights: 8,
    },
    food: {
      summary: "All breakfasts and dinners",
      detail: [
        "Khasi home cooking at the homestay and in the gorge: jadoh, tungrymbai, smoked pork, and plenty without it.",
        "Shillong has genuinely good food and we leave the lunches to you there.",
        "Vegetarians are fine but should expect a narrower choice in the villages. Tell us at booking.",
      ],
    },
    included: [
      "8 nights as listed, twin share",
      "Breakfast and dinner daily",
      "Guwahati airport transfers both ways",
      "Car and driver throughout",
      "Khasi village guides on every walk",
      "All entries, caves, boats and permits",
      "Your numbered Destination Card",
    ],
    excluded: ["Flights to Guwahati", "Lunches in Shillong", ...STANDARD_EXCLUDED],
    departures: [
      {
        id: "shl-2026-11-07",
        start: "2026-11-07",
        end: "2026-11-15",
        origins: [
          { city: "kolkata", pricePerPerson: 62900, singleSupplement: 0, seatsTotal: 6, seatsAvailable: 4, minSeats: 2, status: "open", pickup: "Make your own way to Guwahati — met on arrival" },
        ],
      },
      {
        id: "shl-2027-02-27",
        start: "2027-02-27",
        end: "2027-03-07",
        origins: [
          { city: "kolkata", pricePerPerson: 62900, singleSupplement: 0, seatsTotal: 6, seatsAvailable: 6, minSeats: 2, status: "open", pickup: "Make your own way to Guwahati — met on arrival" },
        ],
      },
      {
        id: "shl-2027-03-20",
        start: "2027-03-20",
        end: "2027-03-28",
        origins: [
          { city: "kolkata", pricePerPerson: 64900, singleSupplement: 0, seatsTotal: 6, seatsAvailable: 6, minSeats: 2, status: "open", pickup: "Make your own way to Guwahati — met on arrival" },
        ],
      },
    ],
    faqs: [
      { q: "How hard is Nongriat really?", a: "3,500 steps down and the same back up, spread over four hours each way, on a maintained stone staircase with handrails in places. No technical ground, but if you have knee trouble it is the one thing on this trip to think hard about. You can skip it and we will rearrange the two days." },
      { q: "Why not travel in the monsoon?", a: "Because Sohra in July gets several metres of rain and most of the paths are unusable or genuinely dangerous. October–November and late February–April give you full waterfalls and walkable ground." },
      { q: "Is there phone signal?", a: "In Shillong and Sohra, yes. In the gorge at Nongriat, none at all for the night you are down there." },
      { q: "Do we need permits?", a: "Indian nationals need none for Meghalaya. Foreign nationals need to register at Dawki for the border stretch; we handle it." },
    ],
    seo: {
      title: "Meghalaya trip, 9 days: root bridges and Dawki",
      description:
        "Nine days in Meghalaya from Guwahati: a night by the double-decker root bridge at Nongriat, Nohkalikai, Mawlynnong, the Umngot at Dawki and Laitlum.",
    },
    provisional: true,
  },

  {
    slug: "rajasthan-fort-and-lake",
    type: "vacation",
    destination: "jaisalmer",
    name: "Rajasthan: Fort and Lake",
    subline: "Eight nights, two cities, one long drive between them.",
    days: 9,
    nights: 8,
    pace: "Easy",
    groupSize: "Your own party, 2–6",
    bestFor: "A first long trip to India, families, second honeymoons",
    why: [
      "The two best things in Rajasthan are three hundred and ninety kilometres apart: a sandstone fort that is still a town, and a city laid out to be seen from the water. Most itineraries try to add four more cities between them and give each one a night.",
      "This gives you four nights in each, a private car and driver for the whole stretch, and a day on the road through Pokhran and the Jodhpur ridge that is a genuine part of the trip rather than a transfer to be endured.",
      "It is stay-led: you make your own way to Jaisalmer and leave from Udaipur, and the only scheduled things are the ones you ask for.",
    ],
    curatorNote:
      "Break the drive at Ranakpur, not Jodhpur. The marble temple at four in the afternoon, with the light coming through fourteen hundred carved pillars, is the thing nobody expects.",
    experiences: [
      { name: "The Fort at Opening", line: "Jaisalmer's Jain temples, before the first group.", when: "On request · any morning" },
      { name: "A Night in the Thar", line: "One night out at a small camp near Khuri, arranged for you.", when: "Night 03" },
      { name: "The Pokhran Road", line: "Jaisalmer to Udaipur with a driver, stopping where you like.", when: "Day 05 · all day" },
      { name: "Ranakpur, late", line: "Fourteen hundred carved pillars at four in the afternoon.", when: "Day 05 · 16:00" },
      { name: "The Early Boat", line: "A private rowboat on Pichola at 06:30.", when: "On request · any morning" },
      { name: "The City Palace, with a guide", line: "Booked for opening time.", when: "On request · any day" },
    ],
    transit: null,
    assembly: "Day 1 · from 13:00 · Haveli courtyard, inside Jaisalmer fort",
    itinerary: [
      {
        day: 1,
        title: "Jaisalmer — inside the walls",
        rows: [
          { time: "13:00", title: "Arrival and check-in", line: "Met at Jaisalmer airport or station. Bags carried into the fort by hand.", kind: "logistics" },
          { time: "18:30", title: "The ramparts at sunset", kind: "experience", duration: "1.5h" },
          { time: "20:30", title: "Dinner on the roof", kind: "meal" },
        ],
      },
      {
        day: 2,
        title: "The fort, and the town below it",
        rows: [
          { time: "07:00", title: "The Fort at Opening", line: "Arranged the evening before.", kind: "experience", duration: "2h" },
          { time: "11:00", title: "Yours", kind: "free" },
          { time: "17:00", title: "Bada Bagh, or the havelis", line: "Driver on call. Either works at this hour.", kind: "experience", duration: "2h" },
        ],
      },
      {
        day: 3,
        title: "Out to the desert",
        rows: [
          { time: "15:00", title: "Drive to Khuri", line: "An hour and a half south-west.", kind: "logistics", duration: "1.5h" },
          { time: "17:30", title: "A Night in the Thar", line: "Walked out onto the dunes for sunset.", kind: "experience", duration: "2h" },
          { time: "20:30", title: "Dinner at camp", kind: "meal" },
        ],
      },
      {
        day: 4,
        title: "Back, and a slow day",
        rows: [
          { time: "06:00", title: "Dawn on the dunes", kind: "experience", duration: "1.5h" },
          { time: "11:00", title: "Back inside the fort", kind: "logistics" },
          { time: "13:00", title: "Yours", line: "Last full day in Jaisalmer. Nothing scheduled.", kind: "free" },
        ],
      },
      {
        day: 5,
        title: "The long drive",
        rows: [
          { time: "07:30", title: "The Pokhran Road", line: "390 km with a driver. Stop wherever you want.", kind: "experience", duration: "6h" },
          { time: "13:00", title: "Lunch near Jodhpur", kind: "meal" },
          { time: "16:00", title: "Ranakpur, late", line: "The Adinath temple in the afternoon light.", kind: "experience", duration: "1.5h" },
          { time: "19:30", title: "Udaipur check-in", line: "The last hundred metres by boat.", kind: "logistics" },
        ],
      },
      {
        day: 6,
        title: "Udaipur — the lake",
        rows: [
          { time: "06:30", title: "The Early Boat", kind: "experience", duration: "1.5h" },
          { time: "11:00", title: "Yours", kind: "free" },
          { time: "20:00", title: "A Mewari Table", line: "On your terrace, if you ordered it that morning.", kind: "meal" },
        ],
      },
      {
        day: 7,
        title: "The city",
        rows: [
          { time: "09:30", title: "The City Palace, with a guide", kind: "experience", duration: "2h" },
          { time: "13:00", title: "Lunch in town", kind: "free" },
          { time: "18:30", title: "Monsoon Palace at sunset", kind: "experience", duration: "2h" },
        ],
      },
      {
        day: 8,
        title: "The last full day",
        rows: [
          { time: "06:30", title: "The Early Boat, again", kind: "experience", duration: "1.5h" },
          { time: "11:00", title: "Yours", kind: "free" },
          { time: "20:00", title: "The last table", line: "Dinner on the terrace. Both numbered Destination Cards are left with the bill.", kind: "experience", duration: "2h" },
        ],
      },
      {
        day: 9,
        title: "Out",
        rows: [
          { time: "09:00", title: "Breakfast", kind: "meal" },
          { time: "12:00", title: "Check-out and transfer", line: "Udaipur airport is forty minutes away.", kind: "logistics" },
        ],
      },
    ],
    stay: {
      type: "Fort haveli, a desert camp and a lake-facing suite",
      name: "Jaisalmer fort haveli (3) · Khuri camp (1) · East Pichola haveli (4)",
      room: "Twin share or suite, en-suite throughout",
      checkIn: "Day 1 · 13:00",
      checkOut: "Day 9 · 12:00",
      nights: 8,
    },
    food: {
      summary: "Breakfast daily, plus four dinners",
      detail: [
        "Breakfast every morning at whichever house you are in.",
        "Dinners included on nights 1, 3, 5 and 8 — the roof, the camp, the arrival in Udaipur, and the last table.",
        "Everything else is yours to choose; both kitchens cook to order.",
      ],
    },
    included: [
      "8 nights as listed",
      "Breakfast daily and four dinners",
      "Arrival and departure transfers",
      "Private car and driver for all nine days, including the Jaisalmer–Udaipur drive",
      "One night at a desert camp near Khuri",
      "Two private boats on Pichola, and a City Palace guide",
      "Two numbered Destination Cards — one for each city",
    ],
    excluded: ["Flights or trains to Jaisalmer and out of Udaipur", "Meals other than those listed", ...STANDARD_EXCLUDED],
    departures: [
      {
        id: "rjf-2026-11-28",
        start: "2026-11-28",
        end: "2026-12-06",
        origins: [
          { city: "delhi", pricePerPerson: 96900, singleSupplement: 0, seatsTotal: 6, seatsAvailable: 2, minSeats: 2, status: "open", pickup: "Make your own way — met at Jaisalmer" },
        ],
      },
      {
        id: "rjf-2027-01-30",
        start: "2027-01-30",
        end: "2027-02-07",
        origins: [
          { city: "delhi", pricePerPerson: 96900, singleSupplement: 0, seatsTotal: 6, seatsAvailable: 6, minSeats: 2, status: "open", pickup: "Make your own way — met at Jaisalmer" },
        ],
      },
      {
        id: "rjf-2027-03-06",
        start: "2027-03-06",
        end: "2027-03-14",
        origins: [
          { city: "delhi", pricePerPerson: 99900, singleSupplement: 0, seatsTotal: 6, seatsAvailable: 6, minSeats: 2, status: "open", pickup: "Make your own way — met at Jaisalmer" },
        ],
      },
    ],
    faqs: [
      { q: "Why two Destination Cards?", a: "Because this trip covers two destinations in the collection — 014 Jaisalmer and 016 Udaipur. You get both, numbered to you." },
      { q: "Is the long drive really worth doing by road?", a: "There is no direct train and the flight connects through Delhi or Jaipur, which takes most of a day anyway. With a driver and two stops the road is the better version, and Ranakpur is on it." },
      { q: "Can you do this in reverse?", a: "Yes. Tell us at booking and we will start you in Udaipur and finish in Jaisalmer at the same price." },
      { q: "Is it suitable for children?", a: "From about eight upwards, comfortably. The fort lanes are stepped, the drive is long, and the desert night is cold — but there is nothing on this trip a reasonably game eight-year-old cannot do." },
    ],
    seo: {
      title: "Jaisalmer and Udaipur trip, 9 days with a driver",
      description:
        "Nine private days in Rajasthan: Jaisalmer fort and a night in the Thar, the drive to Udaipur by way of Ranakpur, then four nights on Lake Pichola. For 2 to 6.",
    },
    provisional: true,
  },
  {
    slug: "thailand-islands-and-krabi",
    type: "tour",
    destination: "thailand",
    name: "Thailand: Andaman Islands & Bangkok",
    subline: "Five nights across Bangkok's hidden quarters and Krabi's limestone bays.",
    days: 6,
    nights: 5,
    pace: "Moderate",
    groupSize: "8–10 travellers",
    bestFor: "Island lovers, food explorers, photographers",
    why: [
      "Most Thailand group packages shuffle 40 travellers between crowded tour buses and buffet halls. This journey is designed around dawn longtail crossings, quiet coastal villas, and historic night street food in Bangkok.",
      "We spend two nights in the heritage riverside quarters of Bangkok before flying south to the emerald waters and sea caves of Krabi and Phang Nga.",
    ],
    curatorNote: "The 06:00 sunrise longtail into Phang Nga Bay before the speedboats arrive is pure magic.",
    experiences: [
      { name: "Chao Phraya Dawn Crossing", line: "Private wooden riverboat past Wat Arun before crowds awaken.", when: "Day 02 · 06:30" },
      { name: "Midnight Street Food Trail", line: "Curated tuck-tuck food discovery through Chinatown & Talat Noi.", when: "Day 02 · 20:00" },
      { name: "Phang Nga Hidden Lagoons", line: "Sea canoeing through hollow limestone sea caves at low tide.", when: "Day 04 · 07:30" },
      { name: "Railay Sunset Cliffs", line: "Sunset drinks overlooking Phra Nang beach limestone headlands.", when: "Day 05 · 17:30" },
    ],
    transit: {
      delhi: [{ depart: "Day 0 · 23:30", from: "IGI T3", arrive: "Day 1 · 05:20", to: "Bangkok Suvarnabhumi", mode: "Direct flight" }],
      mumbai: [{ depart: "Day 0 · 23:55", from: "CSMIA T2", arrive: "Day 1 · 05:40", to: "Bangkok Suvarnabhumi", mode: "Direct flight" }],
      bengaluru: [{ depart: "Day 0 · 23:15", from: "BLR T2", arrive: "Day 1 · 04:55", to: "Bangkok Suvarnabhumi", mode: "Direct flight" }],
    },
    assembly: "Day 1 · 10:00 · Riverside Heritage Hotel, Bangkok",
    itinerary: [
      {
        day: 1,
        title: "Bangkok Arrival",
        rows: [
          { time: "10:00", title: "Met at Suvarnabhumi & transfer", kind: "logistics" },
          { time: "14:00", title: "Riverside Check-in", kind: "free" },
          { time: "19:00", title: "Welcome dinner by the river", kind: "meal" },
        ],
      },
      {
        day: 2,
        title: "The Old Quarters",
        rows: [
          { time: "06:30", title: "Chao Phraya Dawn Crossing", kind: "experience", duration: "2h" },
          { time: "13:00", title: "Lunch at old shophouse", kind: "meal" },
          { time: "20:00", title: "Midnight Street Food Trail", kind: "experience", duration: "3h" },
        ],
      },
      {
        day: 3,
        title: "South to Krabi",
        rows: [
          { time: "09:00", title: "Domestic flight to Krabi", kind: "logistics", duration: "1.5h" },
          { time: "13:00", title: "Boutique cliffside resort check-in", kind: "logistics" },
          { time: "18:00", title: "Sunset swim & beachfront dinner", kind: "meal" },
        ],
      },
      {
        day: 4,
        title: "Phang Nga Caves",
        rows: [
          { time: "07:30", title: "Phang Nga Hidden Lagoons", kind: "experience", duration: "5h" },
          { time: "14:00", title: "Fresh catch seafood lunch on Koh Panyee", kind: "meal" },
        ],
      },
      {
        day: 5,
        title: "Railay & Andaman Waters",
        rows: [
          { time: "09:00", title: "Private longtail to island lagoons", kind: "experience", duration: "4h" },
          { time: "17:30", title: "Railay Sunset Cliffs dinner", kind: "meal" },
        ],
      },
      {
        day: 6,
        title: "Departure",
        rows: [
          { time: "10:00", title: "Breakfast & transfer to Krabi International Airport", kind: "logistics" },
        ],
      },
    ],
    stay: {
      type: "Riverside boutique hotel and cliffside Andaman resort",
      name: "Bangkok Riverside Heritage (2) · Krabi Coastal Haven (3)",
      room: "Deluxe Twin or King Room",
      checkIn: "Day 1 · 14:00",
      checkOut: "Day 6 · 11:00",
      nights: 5,
    },
    food: { summary: "Breakfast daily, plus 3 curated regional meals", detail: ["Breakfast at properties", "Chinatown street food trail", "Beachfront seafood dinner"] },
    included: ["5 nights boutique stays", "Daily breakfast & 3 meals", "Domestic Bangkok-Krabi flight", "Private boats in Phang Nga & Krabi", "Airport transfers"],
    excluded: ["International flights from India", ...ABROAD_EXCLUDED],
    departures: [
      {
        id: "tha-2026-11-20",
        start: "2026-11-20",
        end: "2026-11-25",
        origins: [
          { city: "delhi", pricePerPerson: 48500, singleSupplement: 12000, seatsTotal: 10, seatsAvailable: 6, minSeats: 2, status: "open", pickup: "Delhi IGI Airport" },
          { city: "mumbai", pricePerPerson: 48500, singleSupplement: 12000, seatsTotal: 10, seatsAvailable: 5, minSeats: 2, status: "open", pickup: "Mumbai T2" },
          { city: "bengaluru", pricePerPerson: 48500, singleSupplement: 12000, seatsTotal: 10, seatsAvailable: 4, minSeats: 2, status: "open", pickup: "BLR T2" },
        ],
      },
      {
        id: "tha-2026-12-15",
        start: "2026-12-15",
        end: "2026-12-20",
        origins: [
          { city: "delhi", pricePerPerson: 51900, singleSupplement: 12000, seatsTotal: 10, seatsAvailable: 8, minSeats: 2, status: "open", pickup: "Delhi IGI Airport" },
          { city: "mumbai", pricePerPerson: 51900, singleSupplement: 12000, seatsTotal: 10, seatsAvailable: 7, minSeats: 2, status: "open", pickup: "Mumbai T2" },
          { city: "bengaluru", pricePerPerson: 51900, singleSupplement: 12000, seatsTotal: 10, seatsAvailable: 6, minSeats: 2, status: "open", pickup: "BLR T2" },
        ],
      },
      {
        id: "tha-2027-01-15",
        start: "2027-01-15",
        end: "2027-01-20",
        origins: [
          { city: "delhi", pricePerPerson: 51900, singleSupplement: 12000, seatsTotal: 10, seatsAvailable: 10, minSeats: 2, status: "open", pickup: "Delhi IGI Airport" },
          { city: "mumbai", pricePerPerson: 51900, singleSupplement: 12000, seatsTotal: 10, seatsAvailable: 10, minSeats: 2, status: "open", pickup: "Mumbai T2" },
          { city: "bengaluru", pricePerPerson: 51900, singleSupplement: 12000, seatsTotal: 10, seatsAvailable: 10, minSeats: 2, status: "open", pickup: "BLR T2" },
        ],
      },
      {
        id: "tha-2027-02-15",
        start: "2027-02-15",
        end: "2027-02-20",
        origins: [
          { city: "delhi", pricePerPerson: 51900, singleSupplement: 12000, seatsTotal: 10, seatsAvailable: 10, minSeats: 2, status: "open", pickup: "Delhi IGI Airport" },
          { city: "mumbai", pricePerPerson: 51900, singleSupplement: 12000, seatsTotal: 10, seatsAvailable: 10, minSeats: 2, status: "open", pickup: "Mumbai T2" },
          { city: "bengaluru", pricePerPerson: 51900, singleSupplement: 12000, seatsTotal: 10, seatsAvailable: 10, minSeats: 2, status: "open", pickup: "BLR T2" },
        ],
      },
    ],
    faqs: [{ q: "Do Indians need a visa for Thailand?", a: "No. As of December 2026, Indian passport holders get 30 days visa-free as tourists. You fill the free Thailand Digital Arrival Card online in the 3 days before you land, and carry your return ticket and proof of funds. We'll remind you on your booking page." }],
    seo: {
      title: "Thailand tour: Bangkok and Krabi, 6 days",
      description:
        "Six days in Thailand for 8 to 10 people: Bangkok's old quarters and street food, then Krabi, the Phang Nga lagoons by private boat and Railay at sunset.",
    },
    provisional: false,
  },
  {
    slug: "dubai-skylines-and-desert-dunes",
    type: "tour",
    destination: "dubai",
    name: "Dubai: Skylines & Desert Oasis",
    subline: "Four nights from Old Creek spice souks to private desert dunes.",
    days: 5,
    nights: 4,
    pace: "Moderate",
    groupSize: "8–10 travellers",
    bestFor: "Architecture enthusiasts, couples, luxury weekenders",
    why: [
      "A sophisticated encounter with the Emirates: avoid crowded tour buses to experience private desert astronomy camps, heritage dhow crossings on Dubai Creek, and architectural walks.",
    ],
    curatorNote: "The twilight drive deep into the red dunes of Al Marmoom with Bedouin coffee is unforgettable.",
    experiences: [
      { name: "Al Fahidi Heritage Walk", line: "Old wind-tower architecture and coffee museum with a cultural host.", when: "Day 02 · 09:00" },
      { name: "Private Red Dune Camp", line: "Sunset desert drive, falconry, and stargazing under the Arabian sky.", when: "Day 03 · 16:00" },
      { name: "Dubai Marina Yacht Cruise", line: "Sunset yacht cruise past Ain Dubai and the coastline.", when: "Day 04 · 17:00" },
    ],
    transit: {
      delhi: [{ depart: "Day 1 · 08:30", from: "IGI T3", arrive: "Day 1 · 11:15", to: "Dubai DXB", mode: "Direct flight" }],
      mumbai: [{ depart: "Day 1 · 09:00", from: "CSMIA T2", arrive: "Day 1 · 11:00", to: "Dubai DXB", mode: "Direct flight" }],
      bengaluru: [{ depart: "Day 1 · 08:15", from: "BLR T2", arrive: "Day 1 · 10:55", to: "Dubai DXB", mode: "Direct flight" }],
    },
    assembly: "Day 1 · 13:00 · Downtown Hotel, Dubai",
    itinerary: [
      {
        day: 1,
        title: "Arrival in the Emirates",
        rows: [
          { time: "11:30", title: "Private airport transfer", kind: "logistics" },
          { time: "15:00", title: "Downtown hotel check-in", kind: "free" },
          { time: "19:30", title: "Welcome dinner overlooking the skyline", kind: "meal" },
        ],
      },
      {
        day: 2,
        title: "Creek & Spice Souks",
        rows: [
          { time: "09:00", title: "Al Fahidi Heritage Walk", kind: "experience", duration: "3h" },
          { time: "12:30", title: "Traditional Emirati lunch", kind: "meal" },
          { time: "16:00", title: "Abra boat crossing across the Creek", kind: "experience" },
        ],
      },
      {
        day: 3,
        title: "The Silent Dunes",
        rows: [
          { time: "10:00", title: "Morning leisure", kind: "free" },
          { time: "16:00", title: "Private Red Dune Camp & dinner under stars", kind: "experience", duration: "6h" },
        ],
      },
      {
        day: 4,
        title: "Coastline & Architecture",
        rows: [
          { time: "10:00", title: "Museum of the Future private entry", kind: "experience", duration: "2.5h" },
          { time: "17:00", title: "Dubai Marina Yacht Cruise", kind: "experience", duration: "2h" },
        ],
      },
      {
        day: 5,
        title: "Departure",
        rows: [
          { time: "11:00", title: "Check-out & transfer to DXB", kind: "logistics" },
        ],
      },
    ],
    stay: {
      type: "5-star downtown hotel and boutique desert sanctuary",
      name: "Downtown Dubai Suite (4 nights)",
      room: "Executive King Room with Skyline Views",
      checkIn: "Day 1 · 15:00",
      checkOut: "Day 5 · 12:00",
      nights: 4,
    },
    food: { summary: "Breakfast daily plus 2 signature dinners", detail: ["Breakfast at hotel", "Private desert dune dinner", "Marina dinner cruise"] },
    included: ["4 nights luxury stay", "Daily breakfast & 2 dinners", "Private airport transfers", "Desert camp experience", "Yacht cruise"],
    excluded: ["International flights from India", "UAE visa fee (we apply for you)", ...ABROAD_EXCLUDED],
    departures: [
      {
        id: "dxb-2026-11-18",
        start: "2026-11-18",
        end: "2026-11-22",
        origins: [
          { city: "delhi", pricePerPerson: 56900, singleSupplement: 14000, seatsTotal: 10, seatsAvailable: 5, minSeats: 2, status: "open", pickup: "Delhi IGI Airport" },
          { city: "mumbai", pricePerPerson: 56900, singleSupplement: 14000, seatsTotal: 10, seatsAvailable: 4, minSeats: 2, status: "open", pickup: "Mumbai CSMIA" },
          { city: "bengaluru", pricePerPerson: 56900, singleSupplement: 14000, seatsTotal: 10, seatsAvailable: 6, minSeats: 2, status: "open", pickup: "BLR Airport" },
        ],
      },
      {
        id: "dxb-2026-12-10",
        start: "2026-12-10",
        end: "2026-12-14",
        origins: [
          { city: "delhi", pricePerPerson: 59500, singleSupplement: 14000, seatsTotal: 10, seatsAvailable: 8, minSeats: 2, status: "open", pickup: "Delhi IGI Airport" },
          { city: "mumbai", pricePerPerson: 59500, singleSupplement: 14000, seatsTotal: 10, seatsAvailable: 7, minSeats: 2, status: "open", pickup: "Mumbai CSMIA" },
          { city: "bengaluru", pricePerPerson: 59500, singleSupplement: 14000, seatsTotal: 10, seatsAvailable: 6, minSeats: 2, status: "open", pickup: "BLR Airport" },
        ],
      },
      {
        id: "dxb-2027-01-10",
        start: "2027-01-10",
        end: "2027-01-14",
        origins: [
          { city: "delhi", pricePerPerson: 59500, singleSupplement: 14000, seatsTotal: 10, seatsAvailable: 10, minSeats: 2, status: "open", pickup: "Delhi IGI Airport" },
          { city: "mumbai", pricePerPerson: 59500, singleSupplement: 14000, seatsTotal: 10, seatsAvailable: 10, minSeats: 2, status: "open", pickup: "Mumbai CSMIA" },
          { city: "bengaluru", pricePerPerson: 59500, singleSupplement: 14000, seatsTotal: 10, seatsAvailable: 10, minSeats: 2, status: "open", pickup: "BLR Airport" },
        ],
      },
      {
        id: "dxb-2027-02-10",
        start: "2027-02-10",
        end: "2027-02-14",
        origins: [
          { city: "delhi", pricePerPerson: 59500, singleSupplement: 14000, seatsTotal: 10, seatsAvailable: 10, minSeats: 2, status: "open", pickup: "Delhi IGI Airport" },
          { city: "mumbai", pricePerPerson: 59500, singleSupplement: 14000, seatsTotal: 10, seatsAvailable: 10, minSeats: 2, status: "open", pickup: "Mumbai CSMIA" },
          { city: "bengaluru", pricePerPerson: 59500, singleSupplement: 14000, seatsTotal: 10, seatsAvailable: 10, minSeats: 2, status: "open", pickup: "BLR Airport" },
        ],
      },
    ],
    faqs: [{ q: "Do Indians need a visa for Dubai?", a: "Yes. Indian passport holders need a UAE tourist visa before they fly, and we apply for it for you. After booking, you add your passport and a passport-size photo on your booking page, and we upload the approved visa there for you to download." }],
    seo: {
      title: "Dubai group tour, 5 days with a desert camp",
      description:
        "Five days in Dubai for 8 to 10 people: Al Fahidi and the creek souks, a private red-dune desert camp, and a yacht cruise off Dubai Marina.",
    },
    provisional: false,
  },
  {
    slug: "malaysia-towers-and-rainforest",
    type: "tour",
    destination: "malaysia",
    name: "Malaysia: Rainforests & Twin Towers",
    subline: "Five nights across Kuala Lumpur street heritage and Langkawi's ancient canopy.",
    days: 6,
    nights: 5,
    pace: "Moderate",
    groupSize: "8–10 travellers",
    bestFor: "Families, rainforest lovers, culinary explorers",
    why: [
      "A seamless blend of high-energy capital city living and tranquil island biodiversity. Discover colonial Chinatown and the Petronas heights before flying to the pristine geo-forests of Langkawi.",
    ],
    curatorNote: "The sunset boat through Kilim Geoforest Park watching sea eagles circle above the mangroves is unforgettable.",
    experiences: [
      { name: "Petronas & KL Heritage Trail", line: "Petronas heights followed by Chinatown shophouse cafes.", when: "Day 02 · 09:30" },
      { name: "Jalan Alor Hawker Walk", line: "Guided evening tasting of claypot rice, satay, and durian.", when: "Day 02 · 19:30" },
      { name: "Kilim Geoforest Mangroves", line: "Private electric boat through limestone karsts and eagle feeding.", when: "Day 04 · 08:30" },
      { name: "Langkawi SkyBridge Sunset", line: "Cable car ride over the mountain ridges overlooking the Andaman.", when: "Day 05 · 17:00" },
    ],
    transit: {
      delhi: [{ depart: "Day 0 · 23:15", from: "IGI T3", arrive: "Day 1 · 07:10", to: "Kuala Lumpur KLIA", mode: "Direct flight" }],
      mumbai: [{ depart: "Day 0 · 23:25", from: "CSMIA T2", arrive: "Day 1 · 07:15", to: "Kuala Lumpur KLIA", mode: "Direct flight" }],
      bengaluru: [{ depart: "Day 0 · 23:10", from: "BLR T2", arrive: "Day 1 · 06:40", to: "Kuala Lumpur KLIA", mode: "Direct flight" }],
    },
    assembly: "Day 1 · 11:00 · City Center Hotel, Kuala Lumpur",
    itinerary: [
      {
        day: 1,
        title: "Kuala Lumpur Arrival",
        rows: [
          { time: "11:00", title: "Met at KLIA & private transfer", kind: "logistics" },
          { time: "14:00", title: "Check-in at central boutique hotel", kind: "free" },
          { time: "19:00", title: "Welcome dinner with view of Petronas Towers", kind: "meal" },
        ],
      },
      {
        day: 2,
        title: "Towers & Street Food",
        rows: [
          { time: "09:30", title: "Petronas & KL Heritage Trail", kind: "experience", duration: "3h" },
          { time: "19:30", title: "Jalan Alor Hawker Walk", kind: "experience", duration: "2.5h" },
        ],
      },
      {
        day: 3,
        title: "Flight to Langkawi",
        rows: [
          { time: "10:00", title: "Short flight to Langkawi island", kind: "logistics", duration: "1h" },
          { time: "13:00", title: "Beachfront rainforest resort check-in", kind: "free" },
        ],
      },
      {
        day: 4,
        title: "Ancient Mangroves",
        rows: [
          { time: "08:30", title: "Kilim Geoforest Mangroves exploration", kind: "experience", duration: "4h" },
          { time: "13:00", title: "Floating fish farm lunch", kind: "meal" },
        ],
      },
      {
        day: 5,
        title: "Canopy & Coast",
        rows: [
          { time: "10:00", title: "Rainforest nature walk with naturalist", kind: "experience", duration: "2h" },
          { time: "17:00", title: "Langkawi SkyBridge Sunset", kind: "experience", duration: "2.5h" },
        ],
      },
      {
        day: 6,
        title: "Departure",
        rows: [
          { time: "11:00", title: "Check-out & transfer to Langkawi Airport", kind: "logistics" },
        ],
      },
    ],
    stay: {
      type: "Modern luxury hotel and coastal rainforest resort",
      name: "Kuala Lumpur Downtown (2) · Langkawi Coastal Sanctuary (3)",
      room: "Deluxe Twin or King Room",
      checkIn: "Day 1 · 14:00",
      checkOut: "Day 6 · 12:00",
      nights: 5,
    },
    food: { summary: "Daily breakfast and 2 curated meals", detail: ["Breakfast daily", "Jalan Alor street food walk", "Beachfront dinner in Langkawi"] },
    included: ["5 nights accommodation", "Daily breakfast & 2 dinners", "KL-Langkawi domestic flight", "All transfers and entrance passes"],
    excluded: ["International flights from India", "Malaysia eVISA fee, from 1 Jan 2027", ...ABROAD_EXCLUDED],
    departures: [
      {
        id: "mys-2026-11-25",
        start: "2026-11-25",
        end: "2026-11-30",
        origins: [
          { city: "delhi", pricePerPerson: 49900, singleSupplement: 11000, seatsTotal: 10, seatsAvailable: 6, minSeats: 2, status: "open", pickup: "Delhi IGI Airport" },
          { city: "mumbai", pricePerPerson: 49900, singleSupplement: 11000, seatsTotal: 10, seatsAvailable: 5, minSeats: 2, status: "open", pickup: "Mumbai CSMIA" },
          { city: "bengaluru", pricePerPerson: 49900, singleSupplement: 11000, seatsTotal: 10, seatsAvailable: 7, minSeats: 2, status: "open", pickup: "BLR Airport" },
        ],
      },
      {
        id: "mys-2027-01-25",
        start: "2027-01-25",
        end: "2027-01-30",
        origins: [
          { city: "delhi", pricePerPerson: 49900, singleSupplement: 11000, seatsTotal: 10, seatsAvailable: 10, minSeats: 2, status: "open", pickup: "Delhi IGI Airport" },
          { city: "mumbai", pricePerPerson: 49900, singleSupplement: 11000, seatsTotal: 10, seatsAvailable: 10, minSeats: 2, status: "open", pickup: "Mumbai CSMIA" },
          { city: "bengaluru", pricePerPerson: 49900, singleSupplement: 11000, seatsTotal: 10, seatsAvailable: 10, minSeats: 2, status: "open", pickup: "BLR Airport" },
        ],
      },
      {
        id: "mys-2027-02-25",
        start: "2027-02-25",
        end: "2027-03-02",
        origins: [
          { city: "delhi", pricePerPerson: 49900, singleSupplement: 11000, seatsTotal: 10, seatsAvailable: 10, minSeats: 2, status: "open", pickup: "Delhi IGI Airport" },
          { city: "mumbai", pricePerPerson: 49900, singleSupplement: 11000, seatsTotal: 10, seatsAvailable: 10, minSeats: 2, status: "open", pickup: "Mumbai CSMIA" },
          { city: "bengaluru", pricePerPerson: 49900, singleSupplement: 11000, seatsTotal: 10, seatsAvailable: 10, minSeats: 2, status: "open", pickup: "BLR Airport" },
        ],
      },
    ],
    faqs: [{ q: "Do Indians need a visa for Malaysia?", a: "It depends on the date. Until 31 December 2026, Indian passport holders get 30 days visa-free. From 1 January 2027, Malaysia asks Indian travellers for an eVISA, applied for online before the trip. Either way, you fill the free Malaysia Digital Arrival Card in the 3 days before you land. Your booking page shows what your dates need and where to apply." }],
    seo: {
      title: "Malaysia tour: Kuala Lumpur and Langkawi, 6 days",
      description:
        "Six days in Malaysia for 8 to 10 people: the Petronas Towers and Jalan Alor in Kuala Lumpur, then Langkawi's Kilim mangroves and the SkyBridge.",
    },
    provisional: false,
  },
  {
    slug: "singapore-futuristic-garden-city",
    type: "tour",
    destination: "singapore",
    name: "Singapore: The Garden City & Marina Bay",
    subline: "Four nights through rainforest canopies, Michelin street food, and Marina Bay.",
    days: 5,
    nights: 4,
    pace: "Moderate",
    groupSize: "8–10 travellers",
    bestFor: "Architecture lovers, foodies, urban walkers",
    why: [
      "A hyper-curated Singapore journey exploring the contrast between Victorian colonial heritage, Michelin hawker culture, and futuristic bio-domes.",
    ],
    curatorNote: "The evening light and sound show at the Supertree Grove viewed from our reserved lawn area is mesmerizing.",
    experiences: [
      { name: "Gardens by the Bay & Cloud Forest", line: "Private walk through misty indoor waterfalls and mountain dome.", when: "Day 02 · 10:00" },
      { name: "Michelin Hawker Tasting Trail", line: "Liao Fan Soya Sauce Chicken and Katong Laksa with a food author.", when: "Day 02 · 18:30" },
      { name: "Southern Ridges Canopy Walk", line: "Dawn tree-top bridge walk above the rainforest canopy.", when: "Day 03 · 07:30" },
      { name: "Marina Bay Sunset Cocktails", line: "Rooftop lounge overlooking the illuminated city skyline.", when: "Day 04 · 18:30" },
    ],
    transit: {
      delhi: [{ depart: "Day 0 · 23:05", from: "IGI T3", arrive: "Day 1 · 07:25", to: "Singapore Changi T3", mode: "Direct flight" }],
      mumbai: [{ depart: "Day 0 · 23:45", from: "CSMIA T2", arrive: "Day 1 · 07:45", to: "Singapore Changi T3", mode: "Direct flight" }],
      bengaluru: [{ depart: "Day 0 · 23:10", from: "BLR T2", arrive: "Day 1 · 06:20", to: "Singapore Changi T3", mode: "Direct flight" }],
    },
    assembly: "Day 1 · 11:30 · Changi Airport / Marina Bay Hotel",
    itinerary: [
      {
        day: 1,
        title: "Changi & Marina Bay",
        rows: [
          { time: "11:30", title: "Met at Changi & Jewel tour", kind: "logistics" },
          { time: "14:00", title: "Marina Bay area hotel check-in", kind: "free" },
          { time: "19:00", title: "Welcome dinner in historic Clarke Quay", kind: "meal" },
        ],
      },
      {
        day: 2,
        title: "Bio-Domes & Hawker Trail",
        rows: [
          { time: "10:00", title: "Gardens by the Bay & Cloud Forest", kind: "experience", duration: "3h" },
          { time: "18:30", title: "Michelin Hawker Tasting Trail", kind: "experience", duration: "2.5h" },
        ],
      },
      {
        day: 3,
        title: "Canopy & Heritage",
        rows: [
          { time: "07:30", title: "Southern Ridges Canopy Walk", kind: "experience", duration: "2.5h" },
          { time: "14:00", title: "Peranakan heritage shophouses in Joo Chiat", kind: "experience", duration: "2h" },
        ],
      },
      {
        day: 4,
        title: "ArtScience & Skyline",
        rows: [
          { time: "10:30", title: "ArtScience Museum futuristic exhibits", kind: "experience", duration: "2h" },
          { time: "18:30", title: "Marina Bay Sunset Cocktails & Light Show", kind: "meal" },
        ],
      },
      {
        day: 5,
        title: "Departure",
        rows: [
          { time: "11:00", title: "Check-out & private transfer to Changi", kind: "logistics" },
        ],
      },
    ],
    stay: {
      type: "Luxury city hotel overlooking Marina Bay",
      name: "Marina Bay Boutique Hotel (4 nights)",
      room: "Deluxe City / Bay View King Room",
      checkIn: "Day 1 · 14:00",
      checkOut: "Day 5 · 12:00",
      nights: 4,
    },
    food: { summary: "Daily breakfast and 2 curated gourmet dining experiences", detail: ["Breakfast daily", "Hawker food discovery trail", "Marina Bay rooftop dinner"] },
    included: ["4 nights luxury accommodation", "Daily breakfast & 2 dinners", "All transfers and museum admissions", "Hawker food tasting"],
    excluded: ["International flights from India", "Singapore visa fee (we apply for you)", ...ABROAD_EXCLUDED],
    departures: [
      {
        id: "sin-2026-11-22",
        start: "2026-11-22",
        end: "2026-11-26",
        origins: [
          { city: "delhi", pricePerPerson: 64500, singleSupplement: 16000, seatsTotal: 10, seatsAvailable: 5, minSeats: 2, status: "open", pickup: "Delhi IGI Airport" },
          { city: "mumbai", pricePerPerson: 64500, singleSupplement: 16000, seatsTotal: 10, seatsAvailable: 4, minSeats: 2, status: "open", pickup: "Mumbai CSMIA" },
          { city: "bengaluru", pricePerPerson: 64500, singleSupplement: 16000, seatsTotal: 10, seatsAvailable: 6, minSeats: 2, status: "open", pickup: "BLR Airport" },
        ],
      },
      {
        id: "sin-2027-01-22",
        start: "2027-01-22",
        end: "2027-01-26",
        origins: [
          { city: "delhi", pricePerPerson: 64500, singleSupplement: 16000, seatsTotal: 10, seatsAvailable: 10, minSeats: 2, status: "open", pickup: "Delhi IGI Airport" },
          { city: "mumbai", pricePerPerson: 64500, singleSupplement: 16000, seatsTotal: 10, seatsAvailable: 10, minSeats: 2, status: "open", pickup: "Mumbai CSMIA" },
          { city: "bengaluru", pricePerPerson: 64500, singleSupplement: 16000, seatsTotal: 10, seatsAvailable: 10, minSeats: 2, status: "open", pickup: "BLR Airport" },
        ],
      },
      {
        id: "sin-2027-02-22",
        start: "2027-02-22",
        end: "2027-02-26",
        origins: [
          { city: "delhi", pricePerPerson: 64500, singleSupplement: 16000, seatsTotal: 10, seatsAvailable: 10, minSeats: 2, status: "open", pickup: "Delhi IGI Airport" },
          { city: "mumbai", pricePerPerson: 64500, singleSupplement: 16000, seatsTotal: 10, seatsAvailable: 10, minSeats: 2, status: "open", pickup: "Mumbai CSMIA" },
          { city: "bengaluru", pricePerPerson: 64500, singleSupplement: 16000, seatsTotal: 10, seatsAvailable: 10, minSeats: 2, status: "open", pickup: "BLR Airport" },
        ],
      },
    ],
    faqs: [
      { q: "How easy is Singapore for Indian travellers?", a: "Extremely easy — English is primary, food options are abundant, and transit is world-class." },
      { q: "Do Indians need a visa for Singapore?", a: "Yes. Indian passport holders need a Singapore visa, and it's applied for through an authorised agent, so we do it for you. After booking, you add your passport and a passport-size photo on your booking page. You also fill the free SG Arrival Card online in the 3 days before you land." },
    ],
    seo: {
      title: "Singapore group tour, 5 days",
      description:
        "Five days in Singapore for 8 to 10 people: Gardens by the Bay and the Cloud Forest, a hawker food trail, the Southern Ridges walk and Marina Bay at sunset.",
    },
    provisional: false,
  },
  {
    slug: "vietnam-ha-long-bay-and-hanoi",
    type: "tour",
    destination: "vietnam",
    name: "Vietnam: Ha Long Bay & Ancient Hanoi",
    subline: "Six nights between the French quarter of Hanoi and emerald limestone bays.",
    days: 7,
    nights: 6,
    pace: "Moderate",
    groupSize: "8–10 travellers",
    bestFor: "Culture lovers, landscape photographers, foodies",
    why: [
      "A sensory exploration of northern and central Vietnam: French colonial villas, world-renowned egg coffee, an overnight heritage wooden junk boat in Ha Long Bay, and lantern-lit ancient streets in Hoi An.",
    ],
    curatorNote: "Waking up on a traditional wooden boat anchored in a quiet corner of Lan Ha Bay at 06:00 is serene perfection.",
    experiences: [
      { name: "Hanoi Old Quarter Food Walk", line: "Pho, bun cha, and hidden egg coffee cafes down narrow alleys.", when: "Day 02 · 18:00" },
      { name: "Ha Long Overnight Cruise", line: "Sailing through karst bluffs with sunset tai chi on deck.", when: "Day 03 · 12:30" },
      { name: "Hoi An Riverside Lantern Walk", line: "Centuries-old wooden merchant houses and silk lanterns by the river.", when: "Day 05 · 19:00" },
    ],
    transit: {
      delhi: [{ depart: "Day 0 · 23:50", from: "IGI T3", arrive: "Day 1 · 05:40", to: "Hanoi Noi Bai", mode: "Direct flight" }],
      mumbai: [{ depart: "Day 0 · 23:30", from: "CSMIA T2", arrive: "Day 1 · 05:50", to: "Hanoi Noi Bai", mode: "Direct flight" }],
      bengaluru: [{ depart: "Day 0 · 23:15", from: "BLR T2", arrive: "Day 1 · 05:30", to: "Hanoi Noi Bai", mode: "Direct flight" }],
    },
    assembly: "Day 1 · 10:00 · French Quarter Hotel, Hanoi",
    itinerary: [
      {
        day: 1,
        title: "Hanoi Arrival",
        rows: [
          { time: "10:00", title: "Met at Noi Bai airport & private transfer", kind: "logistics" },
          { time: "14:00", title: "French Quarter boutique hotel check-in", kind: "free" },
          { time: "19:00", title: "Welcome dinner in an old French villa", kind: "meal" },
        ],
      },
      {
        day: 2,
        title: "Ancient Hanoi",
        rows: [
          { time: "09:00", title: "Temple of Literature & Hoan Kiem Lake", kind: "experience", duration: "3h" },
          { time: "18:00", title: "Hanoi Old Quarter Food Walk", kind: "experience", duration: "3h" },
        ],
      },
      {
        day: 3,
        title: "Boarding Ha Long Bay",
        rows: [
          { time: "08:30", title: "Limousine transfer to coastal marina", kind: "logistics", duration: "2.5h" },
          { time: "12:30", title: "Boarding luxury wooden junk boat & lunch", kind: "experience" },
          { time: "16:00", title: "Kayaking through limestone arches", kind: "experience" },
        ],
      },
      {
        day: 4,
        title: "Dawn on the Bay to Danang",
        rows: [
          { time: "06:30", title: "Sunrise Tai Chi on deck & cave visit", kind: "experience" },
          { time: "11:30", title: "Disembarkation & transfer to airport", kind: "logistics" },
          { time: "16:00", title: "Flight to Danang / Hoi An resort check-in", kind: "logistics" },
        ],
      },
      {
        day: 5,
        title: "Lantern-lit Hoi An",
        rows: [
          { time: "09:00", title: "Bicycle ride through organic herb gardens", kind: "experience", duration: "2.5h" },
          { time: "19:00", title: "Hoi An Riverside Lantern Walk & dinner", kind: "meal" },
        ],
      },
      {
        day: 6,
        title: "Quiet Coastal Day",
        rows: [
          { time: "10:00", title: "Leisure morning by the beach or pool", kind: "free" },
          { time: "19:00", title: "Farewell dinner along the Thu Bon river", kind: "meal" },
        ],
      },
      {
        day: 7,
        title: "Departure",
        rows: [
          { time: "10:00", title: "Transfer to Danang International Airport", kind: "logistics" },
        ],
      },
    ],
    stay: {
      type: "Heritage boutique hotel, luxury bay cruise, and beachfront villa",
      name: "Hanoi French Quarter (2) · Ha Long Cruise (1) · Hoi An Riverside (3)",
      room: "Deluxe Twin or King Suite",
      checkIn: "Day 1 · 14:00",
      checkOut: "Day 7 · 11:00",
      nights: 6,
    },
    food: { summary: "Daily breakfast, all meals on cruise, plus 2 curated dinners", detail: ["Breakfast daily", "Full board on Ha Long cruise", "Hanoi street food trail", "Hoi An riverside dinner"] },
    included: ["6 nights accommodation", "All meals during cruise & daily breakfast", "Domestic flight Hanoi-Danang", "All private transfers and permits"],
    excluded: ["International flights from India", "Vietnam e-visa fee", ...ABROAD_EXCLUDED],
    departures: [
      {
        id: "vnm-2026-11-20",
        start: "2026-11-20",
        end: "2026-11-26",
        origins: [
          { city: "delhi", pricePerPerson: 52000, singleSupplement: 13000, seatsTotal: 10, seatsAvailable: 6, minSeats: 2, status: "open", pickup: "Delhi IGI Airport" },
          { city: "mumbai", pricePerPerson: 52000, singleSupplement: 13000, seatsTotal: 10, seatsAvailable: 5, minSeats: 2, status: "open", pickup: "Mumbai CSMIA" },
          { city: "bengaluru", pricePerPerson: 52000, singleSupplement: 13000, seatsTotal: 10, seatsAvailable: 7, minSeats: 2, status: "open", pickup: "BLR Airport" },
        ],
      },
      {
        id: "vnm-2027-01-20",
        start: "2027-01-20",
        end: "2027-01-26",
        origins: [
          { city: "delhi", pricePerPerson: 52000, singleSupplement: 13000, seatsTotal: 10, seatsAvailable: 10, minSeats: 2, status: "open", pickup: "Delhi IGI Airport" },
          { city: "mumbai", pricePerPerson: 52000, singleSupplement: 13000, seatsTotal: 10, seatsAvailable: 10, minSeats: 2, status: "open", pickup: "Mumbai CSMIA" },
          { city: "bengaluru", pricePerPerson: 52000, singleSupplement: 13000, seatsTotal: 10, seatsAvailable: 10, minSeats: 2, status: "open", pickup: "BLR Airport" },
        ],
      },
      {
        id: "vnm-2027-02-20",
        start: "2027-02-20",
        end: "2027-02-26",
        origins: [
          { city: "delhi", pricePerPerson: 52000, singleSupplement: 13000, seatsTotal: 10, seatsAvailable: 10, minSeats: 2, status: "open", pickup: "Delhi IGI Airport" },
          { city: "mumbai", pricePerPerson: 52000, singleSupplement: 13000, seatsTotal: 10, seatsAvailable: 10, minSeats: 2, status: "open", pickup: "Mumbai CSMIA" },
          { city: "bengaluru", pricePerPerson: 52000, singleSupplement: 13000, seatsTotal: 10, seatsAvailable: 10, minSeats: 2, status: "open", pickup: "BLR Airport" },
        ],
      },
    ],
    faqs: [{ q: "How does the Vietnam e-visa work?", a: "You apply on Vietnam's official e-visa site, evisa.gov.vn, with your passport and a photo. It usually takes about 3 working days. Apply at least 3 weeks before the trip, then upload the approved e-visa on your booking page so we can check it." }],
    seo: {
      title: "Vietnam tour: Hanoi, Ha Long Bay and Hoi An, 7 days",
      description:
        "Seven days in Vietnam for 8 to 10 people: a food walk in Hanoi's Old Quarter, an overnight Ha Long Bay cruise, then lantern-lit Hoi An by way of Da Nang.",
    },
    provisional: false,
  },
];
