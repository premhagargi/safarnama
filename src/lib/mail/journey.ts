/**
 * The emails around a booking that the guest or the team should never miss:
 * confirmation, a document sent back, a visa ready, a cancellation with refund,
 * and team alerts. Each goes through the outbox, so it's sent once, never holds
 * up the request, and a failure is retried by the daily job.
 */
import { isDemoPaymentId } from "@/lib/razorpay";
import type { PrismaClient } from "@prisma/client";
import { button, dataTable, escapeHtml, heading, lede, note, plainText, renderEmail, passCard, paragraph } from "@/lib/email-template";
import { liveSiteUrl } from "@/lib/reviews/link";
import { docsUrl } from "@/lib/documents/link";
import { docBookingSelect, findDocBooking, tripOf, type DocBooking } from "@/lib/documents/service";
import { addDays, isDemoBooking } from "@/lib/reviews/eligibility";
import { isTestEmail } from "@/lib/test-data";
import { visaRuleOf } from "@/lib/visas/service";
import { sendOnce } from "./outbox";
import { teamInbox } from "./transport";

const inr = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;
const day = (d: string, year = true) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", ...(year ? { year: "numeric" } : {}), timeZone: "UTC" });
export function dateRange(start: string, end: string): string {
  if (start.slice(0, 7) === end.slice(0, 7)) return `${Number(start.slice(8))}–${day(end)}`;
  return `${day(start, start.slice(0, 4) !== end.slice(0, 4))} – ${day(end)}`;
}
const first = (name: string) => name.trim().split(/\s+/)[0] || "there";
const people = (n: number) => `${n} ${n === 1 ? "traveller" : "travellers"}`;
const bookingUrl = (n: string) => `${liveSiteUrl()}/account/trips/${encodeURIComponent(n)}/`;
const crmUrl = (n: string) => `${liveSiteUrl()}/admin/bookings/?open=${encodeURIComponent(n)}`;

function facts(b: DocBooking) {
  const trip = tripOf(b);
  return {
    trip,
    // Everything but the trip name, for the boarding-pass card.
    passRows: [
      trip.dates ? { label: "Dates", value: escapeHtml(dateRange(trip.dates.start, trip.dates.end)) } : null,
      { label: "Travellers", value: escapeHtml(people(b.travellers)) },
      { label: "Booking", value: escapeHtml(b.bookingNumber), mono: true },
    ],
    rows: [
      { label: "Trip", value: escapeHtml(trip.name) },
      trip.dates ? { label: "Dates", value: escapeHtml(dateRange(trip.dates.start, trip.dates.end)) } : null,
      { label: "Booking", value: escapeHtml(b.bookingNumber), mono: true },
      { label: "Travellers", value: escapeHtml(people(b.travellers)) },
    ],
  };
}

/** Right after a booking is confirmed: to the guest, and a short alert to the team. */
export async function emailBookingConfirmed(prisma: PrismaClient, bookingId: string) {
  const row = await prisma.booking.findUnique({ where: { id: bookingId }, select: { bookingNumber: true, status: true, totalAmount: true } });
  if (!row || row.status !== "CONFIRMED") return;
  const b = await findDocBooking(prisma, row.bookingNumber);
  if (!b) return;
  const { trip, passRows } = facts(b);
  const total = Number(row.totalAmount);
  const rule = visaRuleOf(b);
  const abroad = trip.passportOnly;
  const nextStep = abroad
    ? rule && rule.route === "TEAM"
      ? `Next, add each traveller's passport and a recent photo, so we can arrange the ${rule.country} visa.`
      : rule && rule.route === "GUEST"
        ? `Next, add each traveller's passport. The ${rule.country} visa is yours to apply for, and the page shows how.`
        : "Next, add each traveller's passport. It takes about two minutes a person."
    : null;

  const html = renderEmail({
    preheader: `You're going: ${trip.name}${trip.dates ? `, ${dateRange(trip.dates.start, trip.dates.end)}` : ""}.`,
    eyebrow: "Booking confirmed",
    hero: "booked",
    title: "You're going",
    content: [
      heading("You're going"),
      lede(`Hello ${escapeHtml(first(b.leadName))}, your seats are confirmed. Here are the details to keep.`),
      passCard(trip.name, [...passRows.slice(0, 2), { label: "Paid", value: escapeHtml(inr(total)), accent: true }, passRows[2]]),
      nextStep ? paragraph(escapeHtml(nextStep)) : "",
      nextStep ? button(docsUrl(b.bookingNumber), "Add passports") : button(bookingUrl(b.bookingNumber), "View your booking"),
      note(
        `Your booking, invoice and cancellation options are in <a href="${escapeHtml(bookingUrl(b.bookingNumber))}" style="color:inherit;text-decoration:underline;">your account</a>. Reply to this email if anything looks wrong.`
      ),
    ].join("\n"),
  });
  const text = plainText([
    "You're going",
    "",
    `Hello ${first(b.leadName)}, your seats are confirmed.`,
    "",
    `Trip: ${trip.name}`,
    trip.dates ? `Dates: ${dateRange(trip.dates.start, trip.dates.end)}` : null,
    `Booking: ${b.bookingNumber}`,
    `Travellers: ${people(b.travellers)}`,
    `Paid: ${inr(total)}`,
    "",
    nextStep ? `${nextStep} ${docsUrl(b.bookingNumber)}` : null,
    `Your booking: ${bookingUrl(b.bookingNumber)}`,
  ]);
  await sendOnce(prisma, { dedupeKey: `booking_confirmed:${b.id}`, kind: "BOOKING_CONFIRMED", to: b.leadEmail, subject: `Booking confirmed: ${trip.name} · ${b.bookingNumber}`, html, text, bookingId: b.id });

  await teamAlert(prisma, {
    key: `team_new_booking:${b.id}`,
    subject: `New booking: ${trip.name} · ${people(b.travellers)} · ${inr(total)}`,
    lines: [`${b.leadName} booked ${trip.name}${trip.dates ? ` (${dateRange(trip.dates.start, trip.dates.end)})` : ""} for ${people(b.travellers)}, ${inr(total)}.`, abroad ? "Passports are needed for this trip." : null],
    bookingNumber: b.bookingNumber,
    bookingId: b.id,
  });
}

/** The team sent a passport, ID or visa back: tell the guest what to fix, with the link. */
export async function emailSentBack(prisma: PrismaClient, bookingId: string, travellerIndex: number, what: "document" | "visa", reason: string, eventId: string) {
  const booking = await prisma.booking.findUnique({ where: { id: bookingId }, select: { bookingNumber: true } });
  const b = booking && (await findDocBooking(prisma, booking.bookingNumber));
  if (!b) return;
  const { trip, rows } = facts(b);
  const who = travellerIndex === 0 ? b.leadName : `traveller ${travellerIndex + 1}`;
  const thing = what === "visa" ? "visa" : trip.passportOnly ? "passport" : "ID";
  const html = renderEmail({
    preheader: `One thing to fix for ${trip.name}.`,
    eyebrow: "Before you travel",
    title: "One thing to fix",
    content: [
      heading("One thing to fix"),
      lede(`Hello ${escapeHtml(first(b.leadName))}, we couldn't use the ${thing} for ${escapeHtml(who)}.`),
      dataTable([...rows, { label: "What to fix", value: escapeHtml(reason), accent: true }]),
      button(docsUrl(b.bookingNumber), `Send the ${thing} again`),
      note("You'll sign in with the account you booked with. Please send it only through this page, not by reply or WhatsApp."),
    ].join("\n"),
  });
  const text = plainText([`One thing to fix`, ``, `Hello ${first(b.leadName)}, we couldn't use the ${thing} for ${who}.`, `What to fix: ${reason}`, ``, `Send it again: ${docsUrl(b.bookingNumber)}`]);
  await sendOnce(prisma, { dedupeKey: `sent_back:${eventId}`, kind: "DOCUMENT_SENT_BACK", to: b.leadEmail, subject: `One thing to fix for ${trip.name} · ${b.bookingNumber}`, html, text, bookingId: b.id });
}

/** Our team uploaded an approved visa: it's ready to download. */
export async function emailVisaReady(prisma: PrismaClient, bookingId: string, travellerIndex: number, eventId: string) {
  const booking = await prisma.booking.findUnique({ where: { id: bookingId }, select: { bookingNumber: true } });
  const b = booking && (await findDocBooking(prisma, booking.bookingNumber));
  if (!b) return;
  const { trip, passRows } = facts(b);
  const rule = visaRuleOf(b);
  const who = travellerIndex === 0 ? b.leadName : `traveller ${travellerIndex + 1}`;
  const country = rule?.country ?? "your";
  const html = renderEmail({
    preheader: `The ${country} visa for ${who} is approved.`,
    eyebrow: "Visa approved",
    hero: "visa",
    title: "Your visa is ready",
    content: [
      heading("Your visa is ready"),
      lede(`Hello ${escapeHtml(first(b.leadName))}, the ${escapeHtml(country)} visa for ${escapeHtml(who)} is approved.`),
      passCard(trip.name, [...passRows.slice(0, 2), { label: "Visa for", value: escapeHtml(who) }, passRows[2]]),
      button(docsUrl(b.bookingNumber), "Download the visa"),
      note("Print a copy and keep it with the passport. Immigration may ask to see it, and some airlines check it at check-in."),
    ].join("\n"),
  });
  const text = plainText([`Your visa is ready`, ``, `The ${country} visa for ${who} is approved.`, `Download it: ${docsUrl(b.bookingNumber)}`, `Print a copy and keep it with the passport.`]);
  await sendOnce(prisma, { dedupeKey: `visa_ready:${eventId}`, kind: "VISA_READY", to: b.leadEmail, subject: `Visa approved for ${trip.name} · ${b.bookingNumber}`, html, text, bookingId: b.id });
}

/** Everything the guest has to send is in: tell the team there's checking to do. */
export async function emailTeamDocumentsIn(prisma: PrismaClient, b: DocBooking) {
  const trip = tripOf(b);
  await teamAlert(prisma, {
    key: `team_docs_in:${b.id}:${new Date().toISOString().slice(0, 10)}`,
    subject: `Passports in to check: ${trip.name} · ${b.bookingNumber}`,
    lines: [`${b.leadName} has sent everything for ${people(b.travellers)}. It's ready to check${visaRuleOf(b)?.route === "TEAM" ? " and to apply for the visa" : ""}.`],
    bookingNumber: b.bookingNumber,
    bookingId: b.id,
  });
}

async function teamAlert(prisma: PrismaClient, a: { key: string; subject: string; lines: Array<string | null>; bookingNumber: string; bookingId: string }) {
  const to = teamInbox();
  if (!to) return;
  const body = a.lines.filter(Boolean) as string[];
  const html = renderEmail({
    preheader: body[0] ?? a.subject,
    eyebrow: "For the team",
    title: a.subject,
    content: [heading(a.subject), ...body.map((l) => lede(escapeHtml(l))), button(crmUrl(a.bookingNumber), "Open in the CRM")].join("\n"),
  });
  await sendOnce(prisma, { dedupeKey: a.key, kind: "TEAM_ALERT", to, subject: a.subject, html, text: plainText([...body, "", crmUrl(a.bookingNumber)]), bookingId: a.bookingId });
}

/** The team refunded money, and maybe cancelled the booking: the guest hears it from us, in writing. */
export async function emailRefundIssued(prisma: PrismaClient, refundId: string) {
  const r = await prisma.refund.findUnique({
    where: { id: refundId },
    select: { id: true, amount: true, deductionAmount: true, status: true, payment: { select: { gatewayPaymentId: true } }, booking: { select: { id: true, bookingNumber: true, status: true, leadName: true, leadEmail: true, travellers: true } } },
  });
  if (!r || r.status === "FAILED") return;
  const b = await findDocBooking(prisma, r.booking.bookingNumber);
  if (!b) return;
  const { trip, rows } = facts(b);
  const cancelled = ["CANCELLED", "REFUNDED"].includes(r.booking.status);
  const amount = Number(r.amount);
  const kept = Number(r.deductionAmount);
  const title = cancelled ? "Your booking is cancelled" : "Part of your payment is coming back";
  // Demo-checkout bookings moved no money, so the email must not promise a bank credit.
  const demo = isDemoPaymentId(r.payment?.gatewayPaymentId);
  const line = demo
    ? cancelled
      ? `your booking is cancelled. It was a demo booking, so no money was taken and nothing comes back to your bank.`
      : `${inr(amount)} is marked as refunded. It was a demo booking, so no money moved. Your booking stays confirmed.`
    : cancelled
    ? `your booking is cancelled and ${inr(amount)} is on its way back to the way you paid.${kept > 0 ? ` ${inr(kept)} is kept as the cancellation fee under the policy.` : ""}`
    : `${inr(amount)} is on its way back to the way you paid. Your booking stays confirmed.`;
  const html = renderEmail({
    preheader: `${inr(amount)} refund for ${trip.name}.`,
    eyebrow: cancelled ? "Cancellation" : "Refund",
    title,
    content: [
      heading(title),
      lede(`Hello ${escapeHtml(first(b.leadName))}, ${escapeHtml(line)}`),
      dataTable([...rows, { label: "Refund", value: escapeHtml(inr(amount)), accent: true }]),
      note(`${demo ? "" : "Banks usually take 5 to 7 working days to show it. "}If you didn't ask for this, reply to this email straight away.`),
    ].join("\n"),
  });
  const text = plainText([title, "", `Hello ${first(b.leadName)}, ${line}`, `Booking: ${b.bookingNumber}`, "", demo ? "" : "Banks usually take 5 to 7 working days to show it."]);
  await sendOnce(prisma, { dedupeKey: `refund:${r.id}`, kind: "REFUND_ISSUED", to: b.leadEmail, subject: `${cancelled ? "Cancelled" : "Refund"}: ${trip.name} · ${b.bookingNumber}`, html, text, bookingId: b.id });
}

/** A guest cancelled from their account: the team should know without opening the CRM. */
export async function emailTeamGuestCancelled(prisma: PrismaClient, bookingId: string, refund: number) {
  const row = await prisma.booking.findUnique({ where: { id: bookingId }, select: { bookingNumber: true } });
  const b = row && (await findDocBooking(prisma, row.bookingNumber));
  if (!b) return;
  const trip = tripOf(b);
  await teamAlert(prisma, {
    key: `team_guest_cancelled:${b.id}`,
    subject: `Cancelled by the guest: ${trip.name} · ${b.bookingNumber}`,
    lines: [`${b.leadName} cancelled ${people(b.travellers)} on ${trip.name}. ${refund > 0 ? `${inr(refund)} is being refunded.` : "No refund was due."}`, "Their seats are back on sale, and any passports for this booking are deleted by the daily job."],
    bookingNumber: b.bookingNumber,
    bookingId: b.id,
  });
}

/** Arrival cards open 3 days before landing (Thailand, Malaysia and Singapore each say so on their official sites). */
export const BEFORE_YOU_FLY_DAYS = 3;

/**
 * Three days before a trip abroad: the arrival card to fill now, the visa and
 * passport to carry, and anything we're still missing. Sent once per booking.
 */
export async function emailBeforeYouFly(prisma: PrismaClient, b: DocBooking): Promise<boolean> {
  const { trip, rows } = facts(b);
  const rule = visaRuleOf(b);
  if (!trip.passportOnly || !trip.dates || !rule) return false;

  const [docs, visas] = await Promise.all([
    prisma.travellerDocument.count({ where: { bookingId: b.id, purgedAt: null, status: { not: "REJECTED" } } }),
    rule.route === "NONE"
      ? Promise.resolve([] as { status: string }[])
      : prisma.travellerVisa.findMany({ where: { bookingId: b.id, purgedAt: null }, select: { status: true } }).catch(() => [] as { status: string }[]),
  ]);
  const visaOk = (s: string) => (rule.route === "TEAM" ? s === "APPROVED" : s === "SUBMITTED" || s === "APPROVED");
  const missingPassports = Math.max(0, b.travellers - docs);
  const missingVisas = rule.route === "NONE" ? 0 : Math.max(0, b.travellers - visas.filter((v) => visaOk(v.status)).length);

  const cards = rule.official.filter((o) => /arrival card/i.test(o.label));
  const todo: string[] = [];
  for (const c of cards) todo.push(`Fill the ${c.label} for each traveller, now that it's within ${BEFORE_YOU_FLY_DAYS} days of landing. It's free on the official site: ${c.url}. Look-alike sites charge for the same form.`);
  if (rule.route !== "NONE") todo.push(`Carry a printed copy of each traveller's ${rule.country} visa, with the passport it was issued for.`);
  todo.push("Check every passport is valid for at least 6 months after you return.");

  const gaps = [
    missingPassports ? `We still don't have ${missingPassports === 1 ? "one passport" : `${missingPassports} passports`}.` : null,
    missingVisas ? (rule.route === "TEAM" ? `${missingVisas === 1 ? "One visa isn't" : `${missingVisas} visas aren't`} approved yet. We'll write as soon as ${missingVisas === 1 ? "it is" : "they are"}.` : `We don't have ${missingVisas === 1 ? "one e-visa" : `${missingVisas} e-visas`} yet.`) : null,
  ].filter((x): x is string => !!x);

  const html = renderEmail({
    preheader: `${trip.name} starts ${day(trip.dates.start)}. Here's what to do before you fly.`,
    eyebrow: "Before you fly",
    art: "plane",
    title: "Three days to go",
    content: [
      heading("Three days to go"),
      lede(`Hello ${escapeHtml(first(b.leadName))}, ${escapeHtml(trip.name)} starts on ${escapeHtml(day(trip.dates.start))}. A few things to do before you fly.`),
      dataTable(rows),
      gaps.length ? lede(`<strong>${escapeHtml(gaps.join(" "))}</strong>${missingPassports || (missingVisas && rule.route !== "TEAM") ? " Please send what's missing today." : ""}`) : "",
      todo.map((t) => lede(`• ${escapeHtml(t)}`)).join("\n"),
      button(docsUrl(b.bookingNumber), gaps.length ? "Send what's missing" : "Open passports and visas"),
      note("Reply to this email if anything about your trip has changed."),
    ].join("\n"),
  });
  const text = plainText([
    "Three days to go",
    "",
    `Hello ${first(b.leadName)}, ${trip.name} starts on ${day(trip.dates.start)}.`,
    `Booking: ${b.bookingNumber}`,
    "",
    ...gaps,
    gaps.length ? "" : null,
    ...todo.map((t) => `- ${t}`),
    "",
    `Passports and visas: ${docsUrl(b.bookingNumber)}`,
  ]);
  return sendOnce(prisma, { dedupeKey: `before_you_fly:${b.id}`, kind: "BEFORE_YOU_FLY", to: b.leadEmail, subject: `Three days to go: ${trip.name} · ${b.bookingNumber}`, html, text, bookingId: b.id });
}

/** Daily job: the before-you-fly email for trips abroad that start in the next 3 days. */
export async function runBeforeYouFly(prisma: PrismaClient, today: string) {
  const run = { sent: 0, failed: 0 };
  const bookings = await prisma.booking.findMany({ where: { status: "CONFIRMED" }, select: docBookingSelect });
  const last = addDays(today, BEFORE_YOU_FLY_DAYS);
  for (const b of bookings) {
    const dates = tripOf(b).dates;
    // A day missed by the job still gets it, as long as the trip hasn't left.
    if (!dates || dates.start <= today || dates.start > last) continue;
    if (isDemoBooking({ bookingNumber: b.bookingNumber, payments: [] }) || isTestEmail(b.leadEmail)) continue;
    let logged = true;
    const already = await prisma.emailMessage
      .findUnique({ where: { dedupeKey: `before_you_fly:${b.id}` }, select: { status: true } })
      .catch(() => {
        logged = false;
        return null;
      });
    if (already?.status === "SENT") continue;
    // Without the email log there's no record of a send, so only the exact day counts.
    if (!logged && dates.start !== last) continue;
    if (await emailBeforeYouFly(prisma, b)) run.sent++;
    else if (tripOf(b).passportOnly) run.failed++;
  }
  return run;
}
