import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

const sent: Array<{ to: string; subject: string; html: string }> = [];
let failNext = 0;
vi.mock("nodemailer", () => ({
  default: {
    createTransport: () => ({
      sendMail: async (m: { to: string; subject: string; html: string }) => {
        if (failNext > 0) {
          failNext--;
          throw new Error("SMTP down");
        }
        sent.push(m);
        return {};
      },
    }),
  },
}));

import { getPrisma } from "@/lib/prisma";
import { indiaDay } from "@/lib/attribution";
import { addDays } from "@/lib/reviews/eligibility";
import { sendOnce, retryFailedEmails } from "@/lib/mail/outbox";
import { emailBookingConfirmed, emailSentBack } from "@/lib/mail/journey";

const prisma = () => getPrisma()!;
const keys: string[] = [];
const packages: string[] = [];
const bookings: string[] = [];

beforeEach(() => {
  process.env.SMTP_USER = "team@example.test";
  process.env.SMTP_PASS = "x";
  sent.length = 0;
  failNext = 0;
});
afterAll(async () => {
  await prisma().emailMessage.deleteMany({ where: { OR: [{ dedupeKey: { in: keys } }, { bookingId: { in: bookings } }] } });
  await prisma().booking.deleteMany({ where: { id: { in: bookings } } });
  await prisma().package.deleteMany({ where: { id: { in: packages } } });
});

const mail = (key: string) => {
  keys.push(key);
  return { dedupeKey: key, kind: "TEST", to: "guest@example.test", subject: "Hello", html: "<p>Hi</p>", text: "Hi" };
};

describe("Sending through the outbox", () => {
  it("sends once per key, however often it's asked", async () => {
    const m = mail(`t-once-${Date.now()}`);
    expect(await sendOnce(prisma(), m)).toBe(true);
    expect(await sendOnce(prisma(), m)).toBe(true);
    expect(sent).toHaveLength(1);
    expect((await prisma().emailMessage.findUniqueOrThrow({ where: { dedupeKey: m.dedupeKey } })).status).toBe("SENT");
  });

  it("keeps a failure, and the daily job sends it later without doubling", async () => {
    const m = mail(`t-retry-${Date.now()}`);
    failNext = 1;
    expect(await sendOnce(prisma(), m)).toBe(false);
    const row = await prisma().emailMessage.findUniqueOrThrow({ where: { dedupeKey: m.dedupeKey } });
    expect(row).toMatchObject({ status: "FAILED", attempts: 1, lastError: "SMTP down" });
    await retryFailedEmails(prisma(), new Date(Date.now() + 11 * 60_000));
    await retryFailedEmails(prisma(), new Date(Date.now() + 22 * 60_000));
    expect(sent.filter((s) => s.to === "guest@example.test")).toHaveLength(1);
    expect((await prisma().emailMessage.findUniqueOrThrow({ where: { dedupeKey: m.dedupeKey } })).status).toBe("SENT");
  });
});

describe("Booking emails", () => {
  async function confirmed(trip: string) {
    const start = addDays(indiaDay(), 50);
    const pkg = await prisma().package.create({ data: { slug: `${trip}--mail-${start}--c${Date.now()}`, name: "Mail test", destination: "x", durationDays: 5, durationNights: 4, priceFrom: 1000, seatsTotal: 10, seatsAvailable: 10 } });
    packages.push(pkg.id);
    const b = await prisma().booking.create({
      data: { bookingNumber: `OXD-BK-MAIL-${Date.now()}`, userId: "admin_1", packageId: pkg.id, status: "CONFIRMED", travellers: 2, leadName: "Ravi Menon", leadEmail: "ravi@guest-mail.in", leadPhone: "+919988776615", totalAmount: 119000 },
    });
    bookings.push(b.id);
    return b;
  }

  it("confirms to the guest with the trip, dates, booking number and next step, and tells the team", async () => {
    const b = await confirmed("dubai-skylines-and-desert-dunes");
    await emailBookingConfirmed(prisma(), b.id);
    await emailBookingConfirmed(prisma(), b.id);
    const guest = sent.filter((s) => s.to === "ravi@guest-mail.in");
    expect(guest).toHaveLength(1);
    expect(guest[0].subject).toContain(b.bookingNumber);
    expect(guest[0].html).toContain("₹1,19,000");
    expect(guest[0].html).toContain(`/documents/${b.bookingNumber}/`);
    expect(guest[0].html).toContain("visa");
    expect(sent.filter((s) => s.to === "team@example.test")).toHaveLength(1);
  });

  it("tells the guest what to fix when something is sent back", async () => {
    const b = await confirmed("thailand-islands-and-krabi");
    await emailSentBack(prisma(), b.id, 1, "document", "The photo is blurred", `evt-${Date.now()}`);
    expect(sent).toHaveLength(1);
    expect(sent[0].html).toContain("The photo is blurred");
    expect(sent[0].html).toContain("traveller 2");
  });
});
