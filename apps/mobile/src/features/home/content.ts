/** The words on the home page, the same as the site's (src/app/page.tsx). */
export const DOORS = [
  { title: "Tours", to: "/tours", line: "Hosted group trips on fixed dates. Small groups, one host the whole way.", meta: "Fixed dates · 20 people at most", photo: require("~assets/home/peaks-above-cloud.webp") as number },
  { title: "Vacations", to: "/vacations", line: "Stay in one great place at your own pace, with just your group.", meta: "Your group · 5 to 8 nights", photo: require("~assets/home/terrace-daybeds.webp") as number },
  { title: "The Club", to: "/club", line: "Perks that start with your first trip: credit, early dates, a members’ card.", meta: "From your first trip", photo: require("~assets/home/the-pour.webp") as number },
] as const;

export const WAY_IN = [
  { step: "I", title: "Start", line: "Request an invite, or book a trip. You begin with a ₹5,000 travel credit." },
  { step: "II", title: "Travel once", line: "Finish one trip and you’re a member: early dates, ₹5,000 credit per trip, a members’ card." },
  { step: "III", title: "Come back", line: "After three trips: first pick of new dates and a direct line to your trip planner." },
] as const;

export const PROMISES = [
  ["Fixed dates", "Every trip has a date, a group size and a minimum, all shown up front."],
  ["A host throughout", "One person with you from the first day to the last."],
  ["Small groups", "Tours run with 20 people at most, often fewer. Vacations are just your group."],
  ["Honest pricing", "The price on the page is the price. No fake countdowns."],
] as const;

export const QUESTIONS = [
  { q: "Do you still do normal tours and vacations?", a: "Yes. Tours are hosted group trips on fixed dates. Vacations are stays you make your own way to, at your own pace. The club is simply the perks you get for travelling with us. You don’t have to be a member to book." },
  { q: "What’s the difference between a tour and a vacation?", a: "A tour is a hosted group trip on a set route, with travel from your city and a host throughout. A vacation is stay-led: you reach one base yourself and set your own pace." },
  { q: "How do I become a member?", a: "Finish any one tour or vacation and you’re a member automatically, tied to the phone number you booked with. Before that, you can request an invite." },
  { q: "Can I travel solo?", a: "Yes, and many people do. On tours you can share a twin room with another solo traveller of the same gender, or pay a single supplement for a room of your own." },
  { q: "How fit do I need to be?", a: "Each trip lists its pace and the longest day on foot. Udaipur and Jaisalmer are easy. Varanasi is moderate. Spiti and Meghalaya involve real walking at altitude or on steps." },
] as const;
