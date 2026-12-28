import nodemailer from "nodemailer";
import { ticketTrackerPath } from "./ticket-access";
import {
  button,
  codePlate,
  dataTable,
  escapeHtml,
  escapeMultiline,
  heading,
  lede,
  note,
  plainText,
  quote,
  renderEmail,
} from "./email-template";
import { supportPhone, SITE } from "@/lib/site";

const SMTP_USER = process.env.SMTP_USER || "";
const SMTP_PASS = process.env.SMTP_PASS || "";
const SMTP_HOST = process.env.SMTP_HOST || "smtp.gmail.com";
const SMTP_PORT = Number(process.env.SMTP_PORT || 465);
const SMTP_SECURE = process.env.SMTP_SECURE === "true" || SMTP_PORT === 465;
// The site's own address: NEXT_PUBLIC_SITE_URL when set, otherwise Vercel's production address.
const SITE_URL = SITE.url;

const CONCIERGE_HOURS =
  "Our team replies within three hours between 08:00 and 22:00 IST.";
/** The team's real number (NEXT_PUBLIC_SUPPORT_PHONE). Unset leaves the phone line out of every mail. */
const CONCIERGE_PHONE = supportPhone().display;

function getTransporter() {
  if (!SMTP_USER || !SMTP_PASS) return null;
  return nodemailer.createTransport({
    host: SMTP_HOST,
    port: SMTP_PORT,
    secure: SMTP_SECURE,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
    connectionTimeout: 4000,
    socketTimeout: 5000,
  });
}

/** Sends immediate confirmation email to traveller when ticket is opened. */
export async function sendTicketConfirmationEmail({
  to,
  name,
  ticketNumber,
  subject,
  category,
  priority,
  bookingNumber,
  message,
}: {
  to: string;
  name: string;
  ticketNumber: string;
  subject: string;
  category: string;
  priority: string;
  bookingNumber?: string | null;
  message: string;
}) {
  // The link carries the ticket's own token so the guest can open the thread without signing in.
  const trackerUrl = `${SITE_URL}${ticketTrackerPath(ticketNumber)}`;
  const transporter = getTransporter();

  console.log(`[Email] Ticket Confirmation dispatch -> ${to} (Ticket: ${ticketNumber})`);

  if (!transporter) {
    console.log(`[Email] SMTP not configured; ticket ${ticketNumber}`);
    return;
  }

  const categoryLabel = category.replace(/_/g, " ");

  const html = renderEmail({
    preheader: `Ticket ${ticketNumber} is open. A trip specialist is reviewing it now.`,
    eyebrow: `Concierge · Ticket ${ticketNumber}`,
    title: `We have your request`,
    content: [
      heading("We have your request"),
      lede(
        `Hello ${escapeHtml(name)}, your request is logged and a trip specialist is reviewing it. You can follow the thread, and reply to it, from the link below.`
      ),
      dataTable([
        { label: "Reference", value: escapeHtml(ticketNumber), mono: true },
        { label: "Subject", value: escapeHtml(subject) },
        { label: "Category", value: escapeHtml(categoryLabel) },
        { label: "Priority", value: escapeHtml(priority), accent: true },
        bookingNumber
          ? { label: "Linked booking", value: escapeHtml(bookingNumber), mono: true }
          : null,
      ]),
      quote("Your message", escapeMultiline(message)),
      button(trackerUrl, "Open the conversation"),
      note(CONCIERGE_HOURS),
      CONCIERGE_PHONE
        ? note(
            `If you are travelling within the next 24 hours, call ${CONCIERGE_PHONE} and your request is moved to the front of the queue.`
          )
        : "",
    ].join("\n"),
  });

  const text = plainText([
    `We have your request`,
    ``,
    `Hello ${name}, your request is logged and a trip specialist is reviewing it.`,
    ``,
    `Reference: ${ticketNumber}`,
    `Subject: ${subject}`,
    `Category: ${categoryLabel}`,
    `Priority: ${priority}`,
    bookingNumber && `Linked booking: ${bookingNumber}`,
    ``,
    `Your message:`,
    message,
    ``,
    `Open the conversation: ${trackerUrl}`,
    ``,
    CONCIERGE_HOURS,
    CONCIERGE_PHONE && `If you are travelling within the next 24 hours, call ${CONCIERGE_PHONE}.`,
  ]);

  try {
    await transporter.sendMail({
      from: `"One X Destiny Concierge" <${SMTP_USER}>`,
      to,
      subject: `Ticket ${ticketNumber} is open: ${subject}`,
      text,
      html,
    });
  } catch (err) {
    console.warn("[Email] Failed to send ticket confirmation:", err);
  }
}

/** Sends notification email when a concierge agent replies to a ticket. */
export async function sendTicketAgentReplyEmail({
  to,
  name,
  ticketNumber,
  subject,
  agentName,
  replyMessage,
}: {
  to: string;
  name: string;
  ticketNumber: string;
  subject: string;
  agentName: string;
  replyMessage: string;
}) {
  // The link carries the ticket's own token so the guest can open the thread without signing in.
  const trackerUrl = `${SITE_URL}${ticketTrackerPath(ticketNumber)}`;
  const transporter = getTransporter();

  if (!transporter) return;

  const html = renderEmail({
    preheader: `${agentName} has replied to ticket ${ticketNumber}.`,
    eyebrow: `Concierge · Ticket ${ticketNumber}`,
    title: `${agentName} has replied`,
    content: [
      heading(`${agentName} has replied`),
      lede(
        `Hello ${escapeHtml(name)}, there is a new response on your request about ${escapeHtml(subject)}.`
      ),
      quote(`${escapeHtml(agentName)} wrote`, escapeMultiline(replyMessage)),
      button(trackerUrl, "Read and reply"),
      note(
        `Replying from the thread keeps everything on ticket ${escapeHtml(ticketNumber)}, so whoever picks it up has the full history.`
      ),
    ].join("\n"),
  });

  const text = plainText([
    `${agentName} has replied`,
    ``,
    `Hello ${name}, there is a new response on your request about ${subject}.`,
    ``,
    `${agentName} wrote:`,
    replyMessage,
    ``,
    `Read and reply: ${trackerUrl}`,
    ``,
    `Replying from the thread keeps everything on ticket ${ticketNumber}.`,
  ]);

  try {
    await transporter.sendMail({
      from: `"One X Destiny Concierge" <${SMTP_USER}>`,
      to,
      subject: `${agentName} replied on ticket ${ticketNumber}: ${subject}`,
      text,
      html,
    });
  } catch (err) {
    console.warn("[Email] Failed to send agent reply email:", err);
  }
}

/** Sends notification email when a ticket is resolved or closed. */
export async function sendTicketClosedEmail({
  to,
  name,
  ticketNumber,
  subject,
  resolutionNotes,
}: {
  to: string;
  name: string;
  ticketNumber: string;
  subject: string;
  resolutionNotes?: string | null;
}) {
  // The link carries the ticket's own token so the guest can open the thread without signing in.
  const trackerUrl = `${SITE_URL}${ticketTrackerPath(ticketNumber)}`;
  const transporter = getTransporter();

  if (!transporter) return;

  const html = renderEmail({
    preheader: `Ticket ${ticketNumber} is resolved. Reply any time to reopen it.`,
    eyebrow: `Concierge · Ticket ${ticketNumber}`,
    title: `This request is now closed`,
    content: [
      heading("This request is now closed"),
      lede(
        `Hello ${escapeHtml(name)}, your request about ${escapeHtml(subject)} has been marked resolved.`
      ),
      dataTable([
        { label: "Reference", value: escapeHtml(ticketNumber), mono: true },
        { label: "Subject", value: escapeHtml(subject) },
        { label: "Status", value: "Resolved", accent: true },
      ]),
      resolutionNotes
        ? quote("How it was resolved", escapeMultiline(resolutionNotes))
        : "",
      button(trackerUrl, "View the conversation"),
      note(
        `If this is not settled, send a reply from the thread and it reopens against the same reference.`
      ),
    ].join("\n"),
  });

  const text = plainText([
    `This request is now closed`,
    ``,
    `Hello ${name}, your request about ${subject} has been marked resolved.`,
    ``,
    `Reference: ${ticketNumber}`,
    `Status: Resolved`,
    resolutionNotes && ``,
    resolutionNotes && `How it was resolved:`,
    resolutionNotes || false,
    ``,
    `View the conversation: ${trackerUrl}`,
    ``,
    `If this is not settled, send a reply from the thread and it reopens against the same reference.`,
  ]);

  try {
    await transporter.sendMail({
      from: `"One X Destiny Concierge" <${SMTP_USER}>`,
      to,
      subject: `Ticket ${ticketNumber} resolved: ${subject}`,
      text,
      html,
    });
  } catch (err) {
    console.warn("[Email] Failed to send ticket closed email:", err);
  }
}

/** Sends the confirmation email when an admin approves a Club Membership Invitation. */
export async function sendClubInvitationApprovedEmail({
  to,
  name,
  passNumber,
  city,
  wishlist,
}: {
  to: string;
  name: string;
  passNumber: string;
  city?: string | null;
  wishlist?: string | null;
}) {
  const portalUrl = `${SITE_URL}/members`;
  const transporter = getTransporter();

  console.log(`[Email] Club Invitation Approval dispatch -> ${to} (Pass: ${passNumber})`);

  if (!transporter) {
    console.log(`[Email] SMTP not configured; portal URL: ${portalUrl}`);
    return;
  }

  const html = renderEmail({
    preheader: `Your membership is confirmed. Pass ${passNumber}.`,
    eyebrow: `Membership · Pass ${passNumber}`,
    art: "suitcase",
    accentBand: "Founding cohort · Batch No 001",
    title: `Your membership is confirmed`,
    content: [
      heading("Your membership is confirmed"),
      lede(
        `Welcome, ${escapeHtml(name)}. Your place in the founding cohort is secured. Early access to each departure, and your member ledger, are open from today.`
      ),
      dataTable([
        { label: "Member pass", value: escapeHtml(passNumber), mono: true },
        { label: "Standing", value: "Founding member" },
        { label: "Welcome credit", value: "&#8377;5,000", accent: true },
        city ? { label: "Home city", value: escapeHtml(city) } : null,
        wishlist ? { label: "Priority circuit", value: escapeHtml(wishlist) } : null,
      ]),
      button(portalUrl, "Enter the member room"),
      note(
        `Keep your pass number to hand when you speak to the concierge. Membership is held in your name and is not transferable.`
      ),
    ].join("\n"),
    footerNote: "One X Destiny · Private club travel",
  });

  const text = plainText([
    `Your membership is confirmed`,
    ``,
    `Welcome, ${name}. Your place in the founding cohort is secured.`,
    `Early access to each departure, and your member ledger, are open from today.`,
    ``,
    `Member pass: ${passNumber}`,
    `Standing: Founding member`,
    `Welcome credit: Rs 5,000`,
    city && `Home city: ${city}`,
    wishlist && `Priority circuit: ${wishlist}`,
    ``,
    `Enter the member room: ${portalUrl}`,
    ``,
    `Keep your pass number to hand when you speak to the concierge.`,
    `Membership is held in your name and is not transferable.`,
  ]);

  try {
    await transporter.sendMail({
      from: `"One X Destiny Private Club" <${SMTP_USER}>`,
      to,
      subject: `Your membership is confirmed (Pass ${passNumber})`,
      text,
      html,
    });
  } catch (err) {
    console.warn("[Email] Failed to send club invitation approval email:", err);
  }
}

/** Sends the one-time verification code used by email sign-in. */
export function renderOtpEmail(otp: string) {
  const html = renderEmail({
    preheader: `${otp} is your verification code. It expires in 10 minutes.`,
    eyebrow: "Account · Verification",
    title: "Your verification code",
    content: [
      heading("Your verification code"),
      lede(
        `Enter this code to confirm your email address and continue. It can be used once.`
      ),
      codePlate(otp),
      note(`The code expires 10 minutes after it was requested.`),
      note(
        `If you did not ask for it, no action is needed and nothing has changed on your account.`
      ),
    ].join("\n"),
  });

  const text = plainText([
    `Your verification code`,
    ``,
    otp,
    ``,
    `Enter this code to confirm your email address and continue. It can be used once,`,
    `and expires 10 minutes after it was requested.`,
    ``,
    `If you did not ask for it, no action is needed and nothing has changed on your account.`,
  ]);

  return { html, text };
}

/** True when the site can send email at all (SMTP is set up). */
export function emailConfigured(): boolean {
  return Boolean(SMTP_USER && SMTP_PASS);
}

/**
 * Sends a guest the link to the itinerary the team built for them.
 * Returns whether the mail went out, so the CRM can say so plainly.
 */
export async function sendItineraryEmail({
  to,
  name,
  reference,
  title,
  sharePath,
  startDate,
  validUntil,
}: {
  to: string;
  name: string;
  reference: string;
  title: string;
  sharePath: string;
  startDate: string | null;
  validUntil: string | null;
}): Promise<boolean> {
  const transporter = getTransporter();
  if (!transporter) return false;
  const url = `${SITE_URL}${sharePath}`;
  const when = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  const first = name.trim().split(/\s+/)[0] || "there";

  const html = renderEmail({
    preheader: `Your day-by-day plan for ${title} is ready to read.`,
    eyebrow: `Itinerary · ${reference}`,
    art: "boardingPass",
    title,
    content: [
      heading(escapeHtml(title)),
      lede(`Hello ${escapeHtml(first)}, here is the plan we put together for you. Read it at your pace, then accept it or tell us what to change.`),
      dataTable([
        { label: "Reference", value: escapeHtml(reference), mono: true },
        ...(startDate ? [{ label: "Starts", value: escapeHtml(when(startDate)) }] : []),
        ...(validUntil ? [{ label: "Held until", value: escapeHtml(when(validUntil)) }] : []),
      ]),
      button(url, "Open your itinerary"),
      note(`This link is only for you. ${CONCIERGE_HOURS}`),
    ].join("\n"),
  });

  const text = plainText([
    title,
    ``,
    `Hello ${first}, here is the plan we put together for you. Read it at your pace, then accept it or tell us what to change.`,
    ``,
    `Reference: ${reference}`,
    startDate ? `Starts: ${when(startDate)}` : false,
    validUntil ? `Held until: ${when(validUntil)}` : false,
    ``,
    `Open your itinerary: ${url}`,
    ``,
    `This link is only for you. ${CONCIERGE_HOURS}`,
  ]);

  try {
    await transporter.sendMail({ from: `"One X Destiny Concierge" <${SMTP_USER}>`, to, subject: `Your itinerary: ${title}`, text, html });
    return true;
  } catch (err) {
    console.warn("[Email] Failed to send itinerary email:", err);
    return false;
  }
}

/** Confirms a cancellation the guest made, with what's coming back. */
export async function sendCancellationEmail({
  to,
  name,
  tripName,
  reference,
  paid,
  refund,
}: {
  to: string;
  name: string;
  tripName: string;
  reference: string;
  paid: number;
  refund: number;
}): Promise<boolean> {
  const transporter = getTransporter();
  if (!transporter) return false;
  const first = name.trim().split(/\s+/)[0] || "there";
  const money = (n: number) => `₹${n.toLocaleString("en-IN")}`;
  const outcome =
    refund > 0
      ? `${money(refund)} of the ${money(paid)} you paid is being refunded to the way you paid. Banks usually take 5 to 7 working days.`
      : paid > 0
        ? "Under the cancellation policy, no refund is due for this cancellation."
        : "You hadn't paid, so there's nothing to refund.";
  const line = `your booking ${reference} for ${tripName} is cancelled. ${outcome}`;

  const html = renderEmail({
    preheader: `${tripName}: booking cancelled.`,
    eyebrow: "Cancellation",
    title: "Your booking is cancelled",
    content: [heading("Your booking is cancelled"), lede(`Hello ${escapeHtml(first)}, ${escapeHtml(line)}`), note("If you didn't ask for this, reply to this email straight away.")].join("\n"),
  });
  const text = plainText([`Your booking is cancelled`, ``, `Hello ${first}, ${line}`, ``, "If you didn't ask for this, reply to this email straight away."]);

  try {
    await transporter.sendMail({ from: `"One X Destiny" <${SMTP_USER}>`, to, subject: `Cancelled: ${tripName} (${reference})`, text, html });
    return true;
  } catch (err) {
    console.warn("[Email] Failed to send cancellation email:", err);
    return false;
  }
}

/** Asks a guest for the travel documents a booking needs. Holds no personal ID details. */
export async function sendDocumentRequestEmail({
  to,
  name,
  tripName,
  url,
  passport,
  reminder,
  bookingNumber,
  dates,
  travellers,
  visa,
}: {
  to: string;
  name: string;
  tripName: string;
  /** The booking's passports page. It opens only after signing in with the booking's account. */
  url: string;
  passport: boolean;
  reminder: boolean;
  bookingNumber: string;
  /** "10–14 Jan 2027" */
  dates: string;
  travellers: number;
  /** What the visa step asks of them, in a few words, or null when there's none. */
  visa: string | null;
}): Promise<boolean> {
  const transporter = getTransporter();
  if (!transporter) return false;
  const first = name.trim().split(/\s+/)[0] || "there";
  const what = passport ? "passport" : "ID";
  const ask = reminder
    ? `we're still missing ${what} details for your trip. We can't arrange your bookings without them.`
    : `to arrange your trip, we need ${what} details for each traveller.`;
  const signIn = "You'll sign in with the account you booked with, so only you can see them.";
  const warning = "Please send them only through this page. Don't reply with photos or send them on WhatsApp.";
  const people = `${travellers} ${travellers === 1 ? "traveller" : "travellers"}`;
  const needed = `${passport ? "A passport for each traveller" : "An ID for each traveller (not Aadhaar)"}${visa ? `, and ${visa}` : ""}.`;

  const html = renderEmail({
    preheader: `${passport ? "Passports" : "ID"} needed for ${tripName}, ${dates}.`,
    eyebrow: "Before you travel",
    art: "passport",
    title: "Your travel documents",
    content: [
      heading(reminder ? "Still needed for your trip" : "Your travel documents"),
      lede(`Hello ${escapeHtml(first)}, ${escapeHtml(ask)}`),
      dataTable([
        { label: "Trip", value: escapeHtml(tripName) },
        { label: "Dates", value: escapeHtml(dates) },
        { label: "Booking", value: escapeHtml(bookingNumber), mono: true },
        { label: "Travellers", value: escapeHtml(people) },
        { label: "What we need", value: escapeHtml(needed), accent: reminder },
      ]),
      button(url, passport ? "Add passports" : "Add ID"),
      note(`${escapeHtml(signIn)} ${escapeHtml(warning)} The page stays open until the day you leave.`),
    ].join("\n"),
  });
  const text = plainText([
    reminder ? "Still needed for your trip" : "Your travel documents",
    ``,
    `Hello ${first}, ${ask}`,
    ``,
    `Trip: ${tripName}`,
    `Dates: ${dates}`,
    `Booking: ${bookingNumber}`,
    `Travellers: ${people}`,
    `What we need: ${needed}`,
    ``,
    `${passport ? "Add passports" : "Add ID"}: ${url}`,
    ``,
    signIn,
    warning,
    `The page stays open until the day you leave.`,
  ]);

  try {
    await transporter.sendMail({
      from: `"One X Destiny" <${SMTP_USER}>`,
      to,
      subject: `${reminder ? "Reminder: " : ""}${passport ? "Passports" : "ID"} needed for ${tripName} · ${bookingNumber}`,
      text,
      html,
    });
    return true;
  } catch (err) {
    console.warn("[Email] Failed to send document request:", err);
    return false;
  }
}

/** Asks a guest to review the trip they just finished. Returns whether the mail went out. */
export async function sendReviewRequestEmail({
  to,
  name,
  tripName,
  url,
  reminder,
}: {
  to: string;
  name: string;
  tripName: string;
  /** Full private link for this booking. */
  url: string;
  reminder: boolean;
}): Promise<boolean> {
  const transporter = getTransporter();
  if (!transporter) return false;
  const first = name.trim().split(/\s+/)[0] || "there";
  const ask = reminder
    ? `you haven't told us about ${tripName} yet. If you have two minutes, we'd like to hear how it went. This is the last time we'll ask.`
    : `you're back from ${tripName}, and we'd like to hear how it went: what we got right, and what we didn't.`;
  const closing = "We read every review. Good or bad, it can go on the trip page for the next guest to read.";

  const html = renderEmail({
    preheader: `Two minutes on ${tripName}: the good and the bad.`,
    eyebrow: "After your trip",
    title: "How was your trip?",
    content: [
      heading("How was your trip?"),
      lede(`Hello ${escapeHtml(first)}, ${escapeHtml(ask)}`),
      button(url, "Write your review"),
      note(`${closing} This link is only for you and works for 90 days.`),
    ].join("\n"),
  });
  const text = plainText([`How was your trip?`, ``, `Hello ${first}, ${ask}`, ``, `Write your review: ${url}`, ``, closing, `This link is only for you and works for 90 days.`]);

  try {
    await transporter.sendMail({
      from: `"One X Destiny" <${SMTP_USER}>`,
      to,
      subject: reminder ? `A last note about ${tripName}` : `How was ${tripName}?`,
      text,
      html,
    });
    return true;
  } catch (err) {
    console.warn("[Email] Failed to send review request:", err);
    return false;
  }
}
