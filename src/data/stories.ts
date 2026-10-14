/**
 * PLACEHOLDER STORIES — sample editorial written to show the Stories format
 * (plan §5: 800–1,200 word reported pieces tied to a trip). Replace with
 * commissioned stories before launch. Facts here are general and should be
 * checked by the writer who reports the real piece.
 */
import type { Story } from "./types";

export const STORIES: Story[] = [
  {
    slug: "the-old-city-before-nine",
    title: "The Old City before nine",
    dek: "Hyderabad has two good hours a day. We built a trip around both.",
    destination: "hyderabad",
    relatedTrip: "hyderabad-old-city",
    readMinutes: 6,
    published: "2026-10-12",
    author: "ONEX Stories",
    body: [
      { type: "p", text: "At half past six, the lanes south of Charminar belong to the people who live in them. Shutters are still down. A man sweeps the front of a shop that will sell bangles in four hours. The only crowd is at the café counter, where the first trays of Osmania biscuits have come out of the oven and the chai is being poured from a height." },
      { type: "p", text: "Most people who visit Hyderabad never see this. They arrive at eleven, by which time the heat has settled into the stone and the traffic has settled into the lanes. They see the monument, buy a box of something, and leave with the impression of a city that is loud, hot and very busy. It is all of those things at noon. It is something else at dawn." },
      { type: "h2", text: "Two hours, not twelve" },
      { type: "p", text: "When we started planning a Hyderabad trip, we kept coming back to the same problem. The city’s best moments are short and they are at the edges of the day. A standard itinerary — fort in the morning, monument after lunch, shopping in the evening — misses almost all of them." },
      { type: "p", text: "So we turned the day around. The trip arrives on an overnight coach and goes straight to breakfast. The afternoon is for sleep. The evening is for Charminar, lit, with the lanes around it still full of people buying and selling and eating. The next morning starts at the Qutb Shahi Tombs at a quarter past six, when the light comes in low across the domes and the gardeners are the only other people there." },
      { type: "quote", text: "The city doesn’t need more hours. It needs the right ones." },
      { type: "h2", text: "The long table" },
      { type: "p", text: "The last evening is a dinner. It is long, it is served from the deg, and it is where your Host hands each traveller their numbered card. We have tried to make it feel less like a group dinner and more like being invited somewhere." },
      { type: "p", text: "If you only remember one thing from the trip, we suspect it will be that table. If you remember two, the second will be the café at half past six." },
    ],
    provisional: true,
  },
  {
    slug: "reading-hampi-on-foot",
    title: "Reading Hampi on foot",
    dek: "Twenty-five square kilometres of ruins, and why the bus sees only six of them.",
    destination: "hampi",
    relatedTrip: "hampi-boulder-kingdom",
    readMinutes: 5,
    published: "2026-10-05",
    author: "ONEX Stories",
    body: [
      { type: "p", text: "The first thing you notice in Hampi is that the landscape looks unfinished. Boulders the size of houses sit balanced on each other at angles that seem temporary. Between them, in every direction, are the remains of the city that ruled most of the south for two centuries." },
      { type: "p", text: "The second thing you notice is the heat. By eleven, the granite has absorbed enough sun to radiate it back at you. This is why a good Hampi trip starts before sunrise and stops at noon." },
      { type: "h2", text: "Up before the light" },
      { type: "p", text: "Matanga Hill is a short, steep climb from the bazaar. At the top, the whole valley spreads out below: the Virupaksha gopuram, the river, the paddy on the far bank, and the boulders going grey to gold as the sun comes up. It is worth the alarm." },
      { type: "quote", text: "The best views here are earned on rock." },
      { type: "h2", text: "With a historian, not a script" },
      { type: "p", text: "The Royal Enclosure makes much more sense with someone who can tell you what you are looking at — and what is missing. That is why the afternoon walk is with a historian rather than a guide reading from a card." },
    ],
    provisional: true,
  },
  {
    slug: "a-week-of-weather",
    title: "A week of weather",
    dek: "What happens when a holiday is built around the stay instead of the sights.",
    destination: "coorg",
    relatedTrip: "coorg-estate-week",
    readMinutes: 4,
    published: "2026-09-28",
    author: "ONEX Stories",
    body: [
      { type: "p", text: "There is a particular kind of tiredness that a weekend trip doesn’t fix. You come home having seen things, but not having rested. That is the problem our Vacations are meant to solve." },
      { type: "p", text: "In Coorg, the answer is a planter’s bungalow on a working estate. The verandah faces the hills. The mist comes in most afternoons. The coffee you drink was picked within sight of the house." },
      { type: "h2", text: "Three mornings, and the rest" },
      { type: "p", text: "We guide three mornings — a walk through the estate with the planter, a morning learning how a bean becomes a cup, and a jeep up to Mandalpatti for the sunrise. Everything else is deliberately empty." },
      { type: "quote", text: "If you’ve been meaning to read a long book, this is the week." },
    ],
    provisional: true,
  },
];

export function getStory(slug: string): Story {
  const s = STORIES.find((x) => x.slug === slug);
  if (!s) throw new Error(`Unknown story ${slug}`);
  return s;
}
