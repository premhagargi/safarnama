/**
 * Every notification the phone app shows, in one place. This is the only file
 * to open to change what they say.
 *
 * Each line has two or three versions; a guest gets one of them, picked by
 * chance but always the same one for the same message. To choose one, delete
 * the others. Curly names like `place` are filled in when it's sent.
 *
 * Two rules. Money coming back, passports, visas and anything gone wrong stay
 * plain. Everything playful still carries the fact: the price, the date, the
 * seats. Nothing private: a lock screen is read by whoever holds the phone, so
 * no amounts paid, no document numbers, no reasons something was sent back.
 */

export interface Words {
  title: string;
  body: string;
}
type Line<F> = (f: F) => [Words, ...Words[]];

const line = <F>(l: Line<F>) => l;
const their = (name: string) => (name === "you" ? "Your" : `${name}’s`);

/* ── Bookings ──────────────────────────────────────────────── */

export const booked = line<{ place: string; dates: string }>(({ place, dates }) => [
  { title: `${place} is on`, body: `Your seats are confirmed for ${dates}. Time to tell the family group.` },
  { title: `You’re going to ${place}`, body: `${dates}. Your seats are confirmed, so the leave application can go in.` },
  { title: `It’s official: ${place}`, body: `Seats confirmed for ${dates}. Everything about the trip is in here.` },
]);

export const cancelledByUs = line<{ place: string; dates: string }>(({ place, dates }) => [
  { title: `Your ${place} booking is cancelled`, body: `This is the trip on ${dates}. Open it to see what happens next, or call us.` },
  { title: `${place} on ${dates} is cancelled`, body: "Open the booking for the details. If this is a surprise, call us." },
]);

/* ── Refunds: plain, and never the amount ──────────────────── */

export const refundSent = line<{ place: string }>(({ place }) => [
  { title: "Your refund is on its way", body: `It’s for ${place}, going back to the way you paid. Banks usually take 5 to 7 working days.` },
  { title: `Refund started for ${place}`, body: "It goes back to the way you paid. Banks usually take 5 to 7 working days to show it." },
]);

export const refundDone = line<{ place: string }>(({ place }) => [
  { title: "Your refund has gone through", body: `This is the one for ${place}. The bank reference is on your booking if you need it.` },
  { title: `${place} refund: done on our side`, body: "Your bank has it now. The reference number is on your booking." },
]);

/** We cancelled it and money is going back: one notification, not two. */
export const cancelledWithRefund = line<{ place: string }>(({ place }) => [
  { title: `Your ${place} booking is cancelled`, body: "Your refund is on its way to the way you paid. Banks usually take 5 to 7 working days." },
]);

/** The demo checkout takes no money, so nothing can come back. */
export const refundDemo = line<{ place: string }>(({ place }) => [
  { title: `Your ${place} booking has changed`, body: "It was a demo booking, so no money moved. Open it to see where things stand." },
]);

/* ── Passports and visas: plain ────────────────────────────── */

export const oneDocumentLeft = line<{ name: string; what: string; place: string; by: string }>(({ name, what, place, by }) => [
  { title: `${their(name)} ${what} is the last step`, body: `Add it by ${by} for ${place}. It takes about 2 minutes.` },
  { title: `One ${what} to go for ${place}`, body: `${their(name)} is the only one left. Please add it by ${by}.` },
]);

export const documentsLeft = line<{ count: number; place: string; by: string }>(({ count, place, by }) => [
  { title: `${count} documents to go for ${place}`, body: `Please add them by ${by}. It’s about 2 minutes a person.` },
  { title: `${place} needs ${count} more documents`, body: `Add them by ${by} and the paperwork is done.` },
]);

export const documentsToday = line<{ place: string }>(({ place }) => [
  { title: `We still need your documents for ${place}`, body: "Please add them today, so there’s time to check them before you leave." },
  { title: `Documents for ${place} are due today`, body: "It takes about 2 minutes a person. Call us if something is holding you up." },
]);

export const sentBack = line<{ name: string; what: string; place: string }>(({ name, what, place }) => [
  { title: `${their(name)} ${what} needs sending again`, body: `It’s for ${place}. Open it to see what to fix.` },
  { title: `One thing to fix for ${place}`, body: `We couldn’t use ${name === "you" ? "your" : `${name}’s`} ${what}. Open it to see why and send it again.` },
]);

export const visaReady = line<{ name: string; country: string }>(({ name, country }) => [
  { title: `${their(name)} ${country} visa is approved`, body: "Download it here, and carry a printed copy with the passport." },
  { title: `${country} visa approved`, body: `${their(name)} is ready to download. Print a copy to carry with the passport.` },
]);

/* ── Before leaving, and on the trip ───────────────────────── */

export const leaveTomorrow = line<{ place: string; time: string; from: string }>(({ place, time, from }) => [
  { title: `${place} tomorrow. Bag packed?`, body: `You set off from ${from} at ${time}. Everything for the day is in your trip.` },
  { title: `One sleep to ${place}`, body: `${time} tomorrow, from ${from}. Charge the phone, find the good shoes.` },
  { title: `Tomorrow, ${place}`, body: `${time} from ${from}. The full plan works without signal, so open it once tonight.` },
]);

export const meetTomorrow = line<{ place: string; time: string; at: string }>(({ place, time, at }) => [
  { title: `${place} starts tomorrow`, body: `Be at ${at} by ${time}. The way there is in your trip.` },
  { title: `One sleep to ${place}`, body: `Tomorrow, ${time}, at ${at}. Charge the phone, find the good shoes.` },
]);

export const flyTomorrow = line<{ place: string }>(({ place }) => [
  { title: `${place} tomorrow. Passport in the bag?`, body: "Carry each passport, a printed visa if you needed one, and the arrival card if there is one." },
  { title: `One sleep to ${place}`, body: "Passports, visa printouts, chargers. The rest of the plan is in your trip." },
]);

/** Set by the phone itself the evening before each day, so it works in the hills with no signal. */
export const tomorrowsPlan = line<{ day: number; time: string; first: string }>(({ day, time, first }) => [
  { title: `Tomorrow starts at ${time}`, body: `Day ${day} opens with: ${first}. Set an alarm, or ask your roommate nicely.` },
  { title: `Day ${day}: ready by ${time}`, body: `First up: ${first}. Sleep well.` },
  { title: `${time} tomorrow`, body: `Day ${day} begins with: ${first}. The rest of the day is in your plan.` },
]);

/* ── Help ──────────────────────────────────────────────────── */

export const helpReply = line<{ number: string }>(() => [
  { title: "We’ve replied to you", body: "Open the conversation to read it and answer." },
  { title: "There’s an answer waiting", body: "Our team wrote back about your question." },
]);

/* ── Trips they looked at. Only with their say-so, never at night, once a week at most ── */

export const priceDropped = line<{ place: string; less: string; price: string; dates: string; city: string }>(({ place, less, price, dates, city }) => [
  { title: `${place} blinked first`, body: `It’s ${less} less now. ${price} for ${dates}, from ${city}.` },
  { title: `${place} just got ${less} cheaper`, body: `${price} for ${dates}, from ${city}. Your patience paid off.` },
  { title: `Remember ${place}? It remembers you`, body: `${less} less than when you looked: ${price} for ${dates}, from ${city}.` },
]);

/** What makes each place worth not missing, in its own words. Used only in `seatsLow`. */
export const NOT_WAITING: Record<string, string> = {
  jaisalmer: "The camels aren’t waiting.",
  kutch: "The white desert is, the seats aren’t.",
  spiti: "The mountains will wait. The seats won’t.",
  udaipur: "The lake stays. The seats go.",
  varanasi: "The boat leaves at sunrise, full or not.",
  meghalaya: "The clouds are booked. Are you?",
  dubai: "The dunes have space. The group nearly doesn’t.",
  thailand: "The beach towels are going down.",
  vietnam: "The bay is big. The boat isn’t.",
  singapore: "Even the queue is moving.",
  malaysia: "The rainforest keeps. The seats don’t.",
};
const WAIT_ANYWHERE = "The seats are going.";

export const seatsLow = line<{ place: string; destination: string; seats: number; day: string }>(({ place, destination, seats, day }) => {
  const left = `${seats} ${seats === 1 ? "seat" : "seats"} left`;
  return [
    { title: `${left} for ${place}`, body: `${NOT_WAITING[destination] ?? WAIT_ANYWHERE} It leaves on ${day}.` },
    { title: `${place}: ${left}`, body: `That’s for ${day}. Decide over chai, not over the weekend.` },
  ];
});

export const newDate = line<{ place: string; dates: string; price: string; city: string }>(({ place, dates, price, city }) => [
  { title: `${place} has a new date for you`, body: `${dates}, from ${city}, ${price}. Maybe this one fits your leave.` },
  { title: `New from ${city}: ${place}`, body: `${dates}, at ${price}. The old dates didn’t suit? Try this one.` },
]);

/** No "your names are saved": the app keeps no names or numbers of a booking that wasn't made. */
export const leftCheckout = line<{ place: string; dates: string }>(({ place, dates }) => [
  { title: `${place} is where you left it`, body: `Seats are still open for ${dates}. Pick up from checkout.` },
  { title: `You were this close to ${place}`, body: `${dates} still has seats. Finish whenever you’re ready.` },
  { title: `Did the doorbell ring?`, body: `You stopped halfway to ${place}. ${dates} is still open.` },
]);
