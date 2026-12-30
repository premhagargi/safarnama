/**
 * POST /api/bookings
 * Creates a new booking and atomically decrements seat count.
 *
 * Flow:
 *  1. Validate request body
 *  2. Look up package, check seats
 *  3. Create Booking row (PENDING) + decrement seatsAvailable atomically (transaction)
 *  4. Return booking number → client initiates payment via /api/payments/create-order
 *
 * Auth: while checkout is the demo (no money taken), a signed-in account is required and
 * each account has daily limits (lib/demo-booking-limits.ts). With live payments a guest
 * may book without an account; the 15-minute hold and the payment itself guard the seats.
 */
import { ageProblem, insuranceRequired } from "@/lib/trip-rules";
import { NextRequest } from "next/server";
import { PAYMENTS_ENABLED } from "@/lib/payments-mode";
import { Prisma } from "@prisma/client";
import { getPrisma } from "@/lib/prisma";
import { getAuthFromRequest } from "@/lib/auth";
import { ok, err, notFound, serverError } from "@/lib/api";
import { normalizePhoneNumber } from "@/lib/phone";
import crypto from "crypto";
import { signBookingToken } from "@/lib/booking-access";
import { allTrips } from "@/data/queries";
import { departureLabel } from "@/lib/departure-label";
import { releaseLapsedHolds } from "@/lib/seat-ledger";
import { recordOptIn } from "@/lib/whatsapp/outbox";
import { asRoomPreference, bookingTotal, singleSupplementFor } from "@/lib/booking-total";
import { recordConversion } from "@/lib/attribution";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { demoCountsFor, demoLimitProblem, demoLimits } from "@/lib/demo-booking-limits";
import { poolFits } from "@/lib/departure-pool";

export const dynamic = "force-dynamic";
// Many database round trips; on a far-away database they need more than the default time.
export const maxDuration = 60;

// Booking hold expires in 15 minutes if payment not initiated
const HOLD_MINUTES = 15;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    if (!body) return err("Invalid request body", 400);

    // ── Who is booking ─────────────────────────────────────
    // The demo confirms a booking with nothing paid, so it needs an account whose inbox a code has proven.
    const auth = getAuthFromRequest(req);
    if (!PAYMENTS_ENABLED && !auth) {
      return err("Please sign in to book. We'll send a code to your email.", 401, "SIGN_IN_REQUIRED");
    }

    const {
      packageSlug,
      travellers = 1,
      leadName,
      leadEmail,
      leadPhone,
      referralCode,
      idempotencyKey,
    } = body;

    // ── Validation ────────────────────────────────────────
    if (!packageSlug) return err("packageSlug is required");
    if (!leadName?.trim()) return err("leadName is required");
    if (!leadEmail?.trim()) return err("leadEmail is required");
    if (!leadPhone?.trim()) return err("leadPhone is required");
    if (typeof travellers !== "number" || !Number.isInteger(travellers) || travellers < 1 || travellers > 20) {
      return err("travellers must be an integer between 1 and 20");
    }

    const phoneResult = normalizePhoneNumber(leadPhone);
    // Optional for older callers; the checkout always sends one.
    const ecIn = body.emergencyContact as { name?: unknown; phone?: unknown; relation?: unknown } | null | undefined;
    let emergency: { name: string; phone: string; relation: string } | null = null;
    if (ecIn && typeof ecIn === "object") {
      const name = String(ecIn.name ?? "").trim().slice(0, 80);
      const ecPhone = normalizePhoneNumber(String(ecIn.phone ?? ""));
      if (!name) return err("Add a name for your emergency contact");
      if (!ecPhone.isValid) return err("Your emergency contact's phone number doesn't look right");
      if (ecPhone.normalized === phoneResult.normalized) return err("Pick an emergency contact who isn't on this trip");
      emergency = { name, phone: ecPhone.normalized, relation: String(ecIn.relation ?? "").trim().slice(0, 40) };
    }
    const wantsWhatsApp = body.whatsappUpdates === true;
    const photoConsent = body.photoConsent === true;
    // Every booking, from the site or the app: each traveller's name and age, 12 and up,
    // under-18s with an adult; trips abroad need the lead's insurance tick.
    const people = Array.isArray(body.manifest) ? (body.manifest as { fullName?: unknown; age?: unknown }[]) : [];
    const ageOf = (v: unknown) => (typeof v === "number" ? v : typeof v === "string" && /^\d{1,3}$/.test(v.trim()) ? Number(v) : NaN);
    if (people.length !== travellers || people.some((t) => typeof t?.fullName !== "string" || t.fullName.trim().length < 2 || !(ageOf(t.age) >= 1 && ageOf(t.age) <= 120))) {
      return err("Add every traveller's name and age.", 400, "TRAVELLERS_REQUIRED");
    }
    const agesWrong = ageProblem(people.map((t) => ageOf(t.age)));
    if (agesWrong) return err(agesWrong, 400, "AGE_RULE");
    const destination = allTrips().find((t) => t.slug === String(packageSlug).split("--")[0])?.destination ?? "";
    if (insuranceRequired(destination) && body.insuranceConfirmed !== true) {
      return err("Confirm travel insurance with medical and evacuation cover for everyone. It's required on trips abroad.", 400, "INSURANCE_REQUIRED");
    }
    if (!phoneResult.isValid) {
      return err("Please provide a valid phone number with country code");
    }

    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    // ── Idempotency guard ─────────────────────────────────
    // If the client sends the same idempotencyKey twice, return the existing booking
    if (idempotencyKey) {
      const existing = await prisma.booking.findUnique({
        where: { idempotencyKey },
        select: {
          bookingNumber: true,
          status: true,
          totalAmount: true,
          packageId: true,
        },
      });
      if (existing) {
        if (wantsWhatsApp) {
          await recordOptIn(prisma, phoneResult.normalized, `booking:${existing.bookingNumber}`).catch(() => null);
        }
        return ok(
          {
            bookingNumber: existing.bookingNumber,
            status: existing.status,
            duplicate: true,
            // The idempotency key is a client-generated random value, so whoever
            // presents it is the party that created the booking.
            accessToken: signBookingToken(existing.bookingNumber),
          },
          200
        );
      }
    }

    // ── Demo limits ─────────────────────────────────────────
    // After the idempotency guard, so a retry of the same booking never counts twice.
    if (!PAYMENTS_ENABLED && auth) {
      const ip = getClientIp(req);
      const burst = ip === "unknown" ? null : checkRateLimit(`booking:${ip}`, demoLimits().perNetworkPerHour, 60 * 60 * 1000);
      if (burst && !burst.allowed) {
        return err("Too many bookings from this network. Please try again in a while.", 429, "RATE_LIMITED");
      }
      const problem = demoLimitProblem(await demoCountsFor(prisma, auth.sub), travellers);
      if (problem) return err(problem.message, problem.status, problem.code);
    }

    // ── Package lookup & seat check ────────────────────────
    let pkg = await prisma.package.findUnique({
      where: { slug: packageSlug },
    });

    if (!pkg) {
      // Look up trip and dynamically seed package row if needed
      for (const t of allTrips()) {
        for (const dep of t.departures) {
          for (const o of dep.origins) {
            if (`${t.slug}--${dep.id}--${o.city}` === packageSlug) {
              // upsert: two guests opening a new departure at once must not race to a 500.
              pkg = await prisma.package.upsert({
                where: { slug: packageSlug },
                update: {},
                create: {
                  slug: packageSlug,
                  name: departureLabel(packageSlug) ?? `${t.name} · ${dep.start}`,
                  type: t.type === "tour" ? "TOUR" : "VACATION",
                  destination: t.destination,
                  durationDays: t.days,
                  durationNights: t.nights,
                  priceFrom: o.pricePerPerson,
                  seatsTotal: o.seatsTotal,
                  seatsAvailable: o.seatsAvailable,
                  shortDesc: t.subline,
                  provisional: t.provisional,
                  isActive: true,
                },
              });
              break;
            }
          }
          if (pkg) break;
        }
        if (pkg) break;
      }
    }

    if (!pkg || !pkg.isActive) return notFound("Package not found");
    // The slug carries the departure date (trip--YYYY-MM-DD--city); a trip that has started can't be booked.
    const depDate = /(\d{4}-\d{2}-\d{2})--[^/]*$/.exec(packageSlug)?.[1];
    if (depDate && depDate <= new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" })) {
      return err("This departure has already left. Please choose another date.", 409, "DEPARTURE_PASSED");
    }
    if (pkg.seatsAvailable < travellers) {
      // Seats held by guests who never paid go back before we say no.
      await releaseLapsedHolds(prisma, { packageId: pkg.id });
      pkg = (await prisma.package.findUnique({ where: { id: pkg.id } })) ?? pkg;
    }
    if (pkg.seatsAvailable < travellers) {
      return err(
        `Only ${pkg.seatsAvailable} seat(s) available`,
        409,
        "SEATS_UNAVAILABLE"
      );
    }

    // ── Atomic transaction: create booking + decrement seats ──
    const room = asRoomPreference(body.roomPreference);
    const supplement = singleSupplementFor(packageSlug);
    if (room === "single" && supplement === null) {
      return err("A private room can't be booked online for this departure. Please ask our team.", 409, "ROOM_UNAVAILABLE");
    }
    const { total: totalAmount } = bookingTotal({
      pricePerPerson: Number(pkg.priceFrom),
      travellers,
      room,
      singleSupplement: supplement ?? 0,
    });
    // The page says what it showed the guest. If the price moved since, stop before anything is booked.
    if (typeof body.payableAmount === "number" && Math.abs(body.payableAmount - totalAmount) > 1) {
      return err("The price has changed since you opened this page. Refresh to see the new total.", 409, "PRICE_CHANGED");
    }
    const iKey = idempotencyKey || crypto.randomUUID();
    const bookingSuffix = crypto.randomInt(100000, 1000000).toString();
    const bookingNumber = `OXD-BK-${new Date().getFullYear()}-${bookingSuffix}`;
    // With online payment off, a reservation has no timer: it waits for the team.
    const expiresAt = PAYMENTS_ENABLED ? new Date(Date.now() + HOLD_MINUTES * 60 * 1000) : null;

    const booking = await prisma!.$transaction(async (tx) => {
      // Every city of a tour departure travels as one group, so the group's size caps them all.
      // This locks the departure's city rows first, so two cities booking at once queue here.
      if (!(await poolFits(tx, packageSlug, travellers))) {
        throw new Error("SEATS_UNAVAILABLE");
      }
      // Take the seats in one conditional write. Postgres locks the row for it, so of two guests
      // asking for the last seats at the same moment, the second's condition fails and it takes nothing.
      const taken = await tx.package.updateMany({
        where: { id: pkg.id, seatsAvailable: { gte: travellers } },
        data: {
          seatsAvailable: { decrement: travellers },
          seatsOnHold: { increment: travellers },
        },
      });
      if (taken.count !== 1) {
        throw new Error("SEATS_UNAVAILABLE");
      }

      // Create booking
      const newBooking = await tx.booking.create({
        data: {
          bookingNumber,
          userId: auth?.sub ?? (await ensureGuestUser(tx, leadEmail, leadName)),
          packageId: pkg.id,
          travellers,
          leadName: leadName.trim(),
          leadEmail: leadEmail.trim().toLowerCase(),
          leadPhone: phoneResult.normalized,
          status: "PENDING",
          totalAmount,
          referralCode: referralCode || null,
          idempotencyKey: iKey,
          expiresAt,
        },
      });

      // Also record the full expedition compliance manifest in Inquiry for admin audit & operations
      await tx.inquiry.create({
        data: {
          kind: "TRIP",
          status: "NEW",
          name: leadName.trim(),
          email: leadEmail.trim().toLowerCase(),
          phone: phoneResult.normalized,
          subject: bookingNumber,
          payload: {
            packageSlug,
            packageName: pkg.name,
            travellers,
            manifest: (body.manifest as unknown) ?? [],
            emergencyContact: emergency,
            dietary: (body.dietary as string) ?? "Standard",
            roomPreference: room,
            gstin: (body.gstin as string) ?? null,
            companyName: (body.companyName as string) ?? null,
            paymentChoice: "full",
            payableAmount: totalAmount,
            whatsappUpdates: wantsWhatsApp,
            photoConsent,
            insuranceConfirmed: body.insuranceConfirmed === true ? new Date().toISOString() : null,
            photoConsentAt: photoConsent ? new Date().toISOString() : null,
          },
        },
      });

      return newBooking;
    }, {
      maxWait: 10000,
      timeout: 25000,
    });

    if (wantsWhatsApp) {
      // Its own table, so a missing table (before a db push) never blocks a booking.
      await recordOptIn(prisma, phoneResult.normalized, `booking:${booking.bookingNumber}`).catch((e) =>
        console.warn("[bookings POST] WhatsApp opt-in not recorded", e)
      );
    }

    // Which campaign brought them. Never blocks a booking.
    await recordConversion(prisma, req, "BOOKING", booking.id);

    return ok(
      {
        bookingNumber: booking.bookingNumber,
        status: booking.status,
        totalAmount: Number(booking.totalAmount),
        currency: "INR",
        expiresAt: booking.expiresAt?.toISOString() ?? null,
        packageName: pkg.name,
        travellers,
        // Lets a guest pay for exactly this booking — see lib/booking-access.ts
        accessToken: signBookingToken(booking.bookingNumber),
      },
      201
    );
  } catch (e: unknown) {
    if (e instanceof Error && e.message === "SEATS_UNAVAILABLE") {
      return err("Seats no longer available. Please try again.", 409, "SEATS_UNAVAILABLE");
    }
    console.error("[bookings POST]", e);
    return serverError();
  }
}

/**
 * Lazily create a guest User row for unauthenticated bookings.
 * This lets us track the booking against a real user record without requiring login first.
 */
async function ensureGuestUser(
  tx: Prisma.TransactionClient,
  email: string,
  name: string
): Promise<string> {
  const normalised = email.trim().toLowerCase();
  const existing = await tx.user.findUnique({ where: { email: normalised } });
  if (existing) return existing.id;

  const user = await tx.user.create({
    data: {
      email: normalised,
      name: name.trim(),
      role: "MEMBER",
    },
  });
  return user.id;
}
