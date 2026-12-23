/**
 * PATCH /api/admin/bookings/[bookingNumber]
 *
 * Administrative booking management:
 *   - Cancel booking (automatically restores package seats)
 *   - Confirm booking manually (e.g. wire transfer / VIP comp)
 *   - Correct lead contact info (email/phone typos)
 *
 * Status changes follow ADMIN_BOOKING_TRANSITIONS (409 otherwise) and move
 * seats only through the seat ledger, so a cancel can never return seats twice.
 * Send an Idempotency-Key header to make a retried click safe.
 *
 * Body: {
 *   status?: "CONFIRMED" | "CANCELLED" | "COMPLETED",
 *   leadName?: string,
 *   leadEmail?: string,
 *   leadPhone?: string,
 *   adminNotes?: string,
 *   noRefundReason?: string,  // required to cancel a booking the guest has paid for
 *   received?: { amount, method, reference?, receivedOn? },  // money paid outside the gateway
 *   noPaymentReason?: string  // confirming with nothing paid (complimentary)
 * }
 *
 * Confirming a booking with no captured payment needs either `received`
 * (recorded as a payment, so it can be refunded later) or `noPaymentReason`;
 * otherwise 409 PAYMENT_REQUIRED.
 *
 * A paid booking is cancelled through a refund (POST /api/admin/refunds with
 * cancelBooking), so the guest's money is always decided. Cancelling one here
 * answers 409 REFUND_REQUIRED unless noRefundReason says why no money goes back.
 */
import { NextRequest } from "next/server";
import { ok, err, notFound, serverError } from "@/lib/api";
import { normalizePhoneNumber } from "@/lib/phone";
import { cameFromFor } from "@/lib/attribution";
import type { BookingStatus, Prisma } from "@prisma/client";
import { requireAdmin, pickEnum, publicErrorMessage } from "@/lib/admin/guard";
import { canAdminTransition } from "@/lib/booking-status";
import {
  confirmBooking,
  releaseBooking,
  LedgerConflictError,
} from "@/lib/seat-ledger";
import { afterResponse, notifyBookingConfirmed } from "@/lib/whatsapp/outbox";
import { emailBookingConfirmed } from "@/lib/mail/journey";
import { pushBookingConfirmed, pushCancelled } from "@/lib/push/events";
import { issueInvoiceFor } from "@/lib/invoice/issue";
import {
  appendPaymentEvent,
  failedCancellationRefund,
  fromPaise,
  unsettledPaidPaise,
} from "@/lib/refund-ledger";
import { readIdempotencyKey, withIdempotency } from "@/lib/idempotency";
import {
  OFFLINE_METHOD_LABELS,
  offlineMethodFromTag,
  offlineMethodTag,
  parseReceivedMoney,
  type ReceivedMoney,
} from "@/lib/offline-payment";
import { departureDates, packageLabel } from "@/lib/departure-label";

export const dynamic = "force-dynamic";
// Many database round trips; on a far-away database they need more than the default time.
export const maxDuration = 60;

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ bookingNumber: string }> },
) {
  try {
    const guard = await requireAdmin(req);
    if (!guard.ok) return guard.response;
    const { prisma } = guard;
    const { bookingNumber } = await params;

    const booking = await prisma.booking.findUnique({
      where: { bookingNumber },
      include: {
        package: true,
        payments: {
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!booking) return notFound("Booking not found");

    // Look up linked compliance manifest inquiry
    const inquiry = await prisma.inquiry.findFirst({
      // Only this booking's own record: matching by phone showed another booking's travellers.
      where: { subject: bookingNumber, kind: "TRIP" },
      orderBy: { createdAt: "desc" },
    });

    const payload = (inquiry?.payload as Record<string, unknown>) || {};
    const owed = await failedCancellationRefund(prisma, booking.id);
    const refunded = await prisma.refund.aggregate({
      where: { bookingId: booking.id, status: "PROCESSED" },
      _sum: { amount: true },
    });

    const cameFrom =
      (await cameFromFor(prisma, "BOOKING", [booking.id])).get(booking.id) ??
      null;

    return ok({
      booking: {
        id: booking.id,
        bookingNumber: booking.bookingNumber,
        status: booking.status,
        travellers: booking.travellers,
        leadName: booking.leadName,
        leadEmail: booking.leadEmail,
        leadPhone: booking.leadPhone,
        totalAmount: Number(booking.totalAmount),
        referralCode: booking.referralCode,
        cameFrom,
        createdAt: booking.createdAt.toISOString(),
        confirmedAt: booking.confirmedAt?.toISOString() ?? null,
        cancelledAt: booking.cancelledAt?.toISOString() ?? null,
        expiresAt: booking.expiresAt?.toISOString() ?? null,
        package: {
          id: booking.package.id,
          slug: booking.package.slug,
          name: packageLabel(booking.package),
          destination: booking.package.destination,
          durationDays: booking.package.durationDays,
          durationNights: booking.package.durationNights,
          priceFrom: Number(booking.package.priceFrom),
          seatsAvailable: booking.package.seatsAvailable,
          seatsTotal: booking.package.seatsTotal,
          departure: departureDates(booking.package.slug),
        },
        payments: booking.payments.map((p) => ({
          id: p.id,
          amount: Number(p.amount),
          currency: p.currency,
          status: p.status,
          gatewayPaymentId: p.gatewayPaymentId,
          gatewayOrderId: p.gatewayOrderId,
          paymentMethod: p.paymentMethod,
          failureReason: p.failureReason,
          createdAt: p.createdAt.toISOString(),
          ...offlineDetails(p.paymentMethod, p.eventLog),
        })),
        // Money that has gone back to the guest.
        refundedAmount: Number(refunded._sum.amount ?? 0),
        // Cancelled, but the bank failed the refund: the guest is still owed this.
        refundOwed: owed
          ? {
              amount: fromPaise(owed.owedPaise),
              refundNumber: owed.refund.refundNumber,
              refundAmount: owed.refund.amount,
              feeKept: owed.refund.deductionAmount,
              speed: owed.refund.speed,
              reason: owed.refund.reason,
              failureReason: owed.refund.failureReason,
              failedAt: owed.refund.failedAt.toISOString(),
            }
          : null,
        manifest: (payload.manifest as unknown[]) || [],
        emergencyContact:
          (payload.emergencyContact as Record<string, unknown>) || null,
        dietary: (payload.dietary as string) || null,
        roomPreference: (payload.roomPreference as string) || "twin",
        gstin: (payload.gstin as string) || null,
        companyName: (payload.companyName as string) || null,
        paymentChoice: (payload.paymentChoice as string) || "full",
        payableAmount:
          (payload.payableAmount as number) || Number(booking.totalAmount),
        adminNotes: inquiry?.adminNotes || null,
        inquiryId: inquiry?.id || null,
      },
    });
  } catch (e) {
    console.error("[admin/bookings/[bookingNumber] GET]", e);
    return serverError();
  }
}

/** How an offline payment came in, read from its record. */
function offlineDetails(method: string | null, eventLog: unknown) {
  const m = offlineMethodFromTag(method);
  if (!m) return { offline: null };
  const entry = Array.isArray(eventLog)
    ? (eventLog as Record<string, unknown>[]).find(
        (e) => e && e.event === "payment.recorded_offline",
      )
    : undefined;
  return {
    offline: {
      method: OFFLINE_METHOD_LABELS[m],
      reference: typeof entry?.reference === "string" ? entry.reference : null,
      receivedOn:
        typeof entry?.receivedOn === "string" ? entry.receivedOn : null,
    },
  };
}

const todayIST = () =>
  new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);

const EDITABLE_STATUSES = [
  "CONFIRMED",
  "CANCELLED",
  "COMPLETED",
] as const satisfies readonly BookingStatus[];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

class BookingRejected extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
  ) {
    super(message);
  }
}

/**
 * Cancelling a booking the guest paid for needs a decision about their money.
 * Without a reason for keeping it, refuse; with one, record it on each payment.
 */
async function guardPaidCancel(
  tx: Prisma.TransactionClient,
  bookingId: string,
  noRefundReason: string | undefined,
  adminId: string,
  now: Date,
): Promise<void> {
  const unsettled = await unsettledPaidPaise(tx, bookingId);
  if (unsettled <= 0) return;
  if (!noRefundReason) {
    throw new BookingRejected(
      `The guest has paid ₹${fromPaise(unsettled).toLocaleString("en-IN")} that hasn't been refunded. Cancel it with a refund, or say why no money goes back.`,
      409,
      "REFUND_REQUIRED",
    );
  }
  const payments = await tx.payment.findMany({
    where: { bookingId, status: { in: ["CAPTURED", "PARTIAL_REFUND"] } },
    select: { id: true },
  });
  for (const p of payments) {
    await appendPaymentEvent(tx, p.id, {
      event: "booking.cancelled_without_refund",
      reason: noRefundReason,
      unsettledAmount: fromPaise(unsettled),
      adminId,
      timestamp: now.toISOString(),
    });
  }
}

function readNoRefundReason(value: unknown): string | undefined | "invalid" {
  if (value === undefined || value === null || value === "") return undefined;
  if (typeof value !== "string") return "invalid";
  const t = value.trim();
  if (t.length < 5 || t.length > 500) return "invalid";
  return t;
}

type PatchInput = {
  status?: (typeof EDITABLE_STATUSES)[number];
  leadName?: string;
  leadEmail?: string;
  leadPhone?: string;
  adminNotes?: string;
  noRefundReason?: string;
  /** Raw `received` object; parsed against the booking's price once it is read. */
  received?: unknown;
  noPaymentReason?: string;
};

function parsePatch(body: Record<string, unknown>): PatchInput | string {
  const input: PatchInput = {};
  if (body.status !== undefined && body.status !== null && body.status !== "") {
    const status = pickEnum(
      typeof body.status === "string" ? body.status : null,
      EDITABLE_STATUSES,
    );
    if (!status) return "Status must be CONFIRMED, CANCELLED or COMPLETED";
    input.status = status;
  }
  const noRefund = readNoRefundReason(body.noRefundReason);
  if (noRefund === "invalid")
    return "Say in 5 to 500 characters why no money goes back";
  if (noRefund) input.noRefundReason = noRefund;
  if (body.received !== undefined && body.received !== null)
    input.received = body.received;
  const noPayment = readNoRefundReason(body.noPaymentReason);
  if (noPayment === "invalid")
    return "Say in 5 to 500 characters why nothing was paid";
  if (noPayment) input.noPaymentReason = noPayment;
  if (input.received && input.noPaymentReason)
    return "Record the money received, or say why nothing was paid, not both";

  if (body.leadName !== undefined) {
    const name = typeof body.leadName === "string" ? body.leadName.trim() : "";
    if (name.length < 2 || name.length > 120)
      return "Lead name must be 2 to 120 characters";
    input.leadName = name;
  }
  if (body.leadEmail !== undefined) {
    const email =
      typeof body.leadEmail === "string"
        ? body.leadEmail.trim().toLowerCase()
        : "";
    if (!EMAIL_RE.test(email) || email.length > 254)
      return "Enter a valid email address";
    input.leadEmail = email;
  }
  if (body.leadPhone !== undefined) {
    const p = normalizePhoneNumber(
      typeof body.leadPhone === "string" ? body.leadPhone : "",
    );
    if (!p.isValid) return "Invalid phone format";
    input.leadPhone = p.normalized;
  }
  if (body.adminNotes !== undefined) {
    if (typeof body.adminNotes !== "string") return "Notes must be text";
    input.adminNotes = body.adminNotes.slice(0, 2000);
  }
  if (Object.keys(input).length === 0) return "Nothing to update";
  return input;
}

/** Apply a status change through the seat ledger. Returns nothing; throws BookingRejected. */
async function applyStatus(
  tx: Prisma.TransactionClient,
  booking: { id: string; status: BookingStatus; totalAmount: Prisma.Decimal },
  to: PatchInput["status"],
  now: Date,
  cancel: {
    noRefundReason?: string;
    adminId: string;
    received?: unknown;
    noPaymentReason?: string;
  },
): Promise<void> {
  if (!to || to === booking.status) return;
  if (!canAdminTransition(booking.status, to)) {
    throw new BookingRejected(
      `A ${booking.status.toLowerCase()} booking can't be moved to ${to.toLowerCase()}`,
      409,
    );
  }
  if (to === "CANCELLED") {
    await guardPaidCancel(
      tx,
      booking.id,
      cancel.noRefundReason,
      cancel.adminId,
      now,
    );
    await releaseBooking(tx, booking.id, "CANCELLED", now);
    return;
  }
  if (to === "CONFIRMED") {
    await recordMoneyIn(tx, booking, now, cancel);
    const res = await confirmBooking(tx, booking.id, now);
    if (!res.confirmed) {
      throw new BookingRejected(
        res.reason === "seats_unavailable"
          ? "Not enough seats are left on this trip to confirm it"
          : "This booking can't be confirmed",
        409,
      );
    }
    return;
  }
  // COMPLETED: the trip happened. Seats stay counted against the departure, as before.
  const res = await tx.booking.updateMany({
    where: { id: booking.id, status: booking.status },
    data: { status: "COMPLETED" },
  });
  if (res.count !== 1)
    throw new LedgerConflictError(
      "Booking changed while it was being updated. Reload and try again.",
    );
}

/**
 * Confirming by hand means the money arrived outside the gateway, or nothing
 * was paid on purpose. Record which, so the booking's money always adds up and
 * an offline payment can be refunded later.
 */
async function recordMoneyIn(
  tx: Prisma.TransactionClient,
  booking: { id: string; totalAmount: Prisma.Decimal },
  now: Date,
  opts: { adminId: string; received?: unknown; noPaymentReason?: string },
): Promise<void> {
  const captured = await tx.payment.count({
    where: {
      bookingId: booking.id,
      status: { in: ["CAPTURED", "PARTIAL_REFUND"] },
    },
  });
  if (captured > 0) return; // The gateway already has the money.
  if (opts.noPaymentReason) {
    await appendBookingNote(
      tx,
      booking.id,
      `Confirmed with nothing paid: ${opts.noPaymentReason}`,
      now,
    );
    return;
  }
  if (opts.received === undefined) {
    throw new BookingRejected(
      "No payment is recorded on this booking. Record the money the guest paid, or say why nothing was paid.",
      409,
      "PAYMENT_REQUIRED",
    );
  }
  const money: ReceivedMoney | string = parseReceivedMoney(
    opts.received,
    Number(booking.totalAmount),
    todayIST(),
  );
  if (typeof money === "string") throw new BookingRejected(money, 400);
  await tx.payment.create({
    data: {
      bookingId: booking.id,
      amount: money.amount,
      currency: "INR",
      status: "CAPTURED",
      paymentMethod: offlineMethodTag(money.method),
      eventLog: [
        {
          event: "payment.recorded_offline",
          method: money.method,
          reference: money.reference,
          receivedOn: money.receivedOn,
          adminId: opts.adminId,
          timestamp: now.toISOString(),
        },
      ],
    },
  });
}

/** Add a dated line to the booking's staff notes without losing what's there. */
async function appendBookingNote(
  tx: Prisma.TransactionClient,
  bookingId: string,
  line: string,
  now: Date,
) {
  const b = await tx.booking.findUniqueOrThrow({
    where: { id: bookingId },
    select: {
      bookingNumber: true,
      leadName: true,
      leadEmail: true,
      leadPhone: true,
    },
  });
  const linked = await tx.inquiry.findFirst({
    where: { subject: b.bookingNumber, kind: "TRIP" },
    orderBy: { createdAt: "desc" },
    select: { adminNotes: true },
  });
  const stamped = `${now.toISOString().slice(0, 10)}: ${line}`;
  await saveNotes(
    tx,
    b,
    linked?.adminNotes ? `${linked.adminNotes}\n${stamped}` : stamped,
  );
}

async function saveNotes(
  tx: Prisma.TransactionClient,
  booking: {
    bookingNumber: string;
    leadName: string;
    leadEmail: string;
    leadPhone: string;
  },
  notes: string,
) {
  const linked = await tx.inquiry.findFirst({
    where: { subject: booking.bookingNumber, kind: "TRIP" },
    orderBy: { createdAt: "desc" },
    select: { id: true },
  });
  if (linked) {
    await tx.inquiry.update({
      where: { id: linked.id },
      data: { adminNotes: notes },
    });
    return;
  }
  await tx.inquiry.create({
    data: {
      kind: "TRIP",
      name: booking.leadName,
      email: booking.leadEmail,
      phone: booking.leadPhone,
      subject: booking.bookingNumber,
      status: "CONTACTED",
      adminNotes: notes,
    },
  });
}

function ledgerError(e: unknown, label: string) {
  if (e instanceof BookingRejected) return err(e.message, e.status, e.code);
  if (e instanceof LedgerConflictError) return err(e.message, 409);
  console.error(label, e);
  return serverError(
    publicErrorMessage(e, "Couldn't update the booking. Nothing was changed."),
  );
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ bookingNumber: string }> },
) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  const { prisma, admin } = guard;
  const { bookingNumber } = await params;

  const body = (await req.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  if (!body || typeof body !== "object") return err("Request body required");

  return withIdempotency(
    {
      prisma,
      scope: `admin.booking.patch:${bookingNumber}`,
      key: readIdempotencyKey(req.headers),
      userId: admin.id,
      body,
      // A status change can record money or move seats, so a retried click must carry a key.
      required:
        body.status !== undefined && body.status !== null && body.status !== "",
    },
    async () => {
      const input = parsePatch(body);
      if (typeof input === "string") return err(input, 400);

      try {
        const updated = await prisma.$transaction(
          async (tx) => {
            const booking = await tx.booking.findUnique({
              where: { bookingNumber },
              select: {
                id: true,
                bookingNumber: true,
                status: true,
                leadName: true,
                leadEmail: true,
                leadPhone: true,
                totalAmount: true,
                package: { select: { slug: true } },
              },
            });
            if (!booking) throw new BookingRejected("Booking not found", 404);
            const now = new Date();

            if (input.status === "COMPLETED") {
              const dates = departureDates(booking.package.slug);
              if (dates && dates.end > todayIST()) {
                throw new BookingRejected(
                  `This trip ends on ${dates.end}. Mark it completed once the guest is back.`,
                  409,
                );
              }
            }

            await applyStatus(tx, booking, input.status, now, {
              noRefundReason: input.noRefundReason,
              adminId: admin.id,
              received: input.received,
              noPaymentReason: input.noPaymentReason,
            });
            if (input.adminNotes !== undefined)
              await saveNotes(tx, booking, input.adminNotes);

            return tx.booking.update({
              where: { id: booking.id },
              data: {
                ...(input.leadName ? { leadName: input.leadName } : {}),
                ...(input.leadEmail ? { leadEmail: input.leadEmail } : {}),
                ...(input.leadPhone ? { leadPhone: input.leadPhone } : {}),
              },
            });
          },
          { maxWait: 10000, timeout: 25000 },
        );

        if (input.status === "CONFIRMED" && updated.status === "CONFIRMED") {
          afterResponse("booking confirmed", () =>
            notifyBookingConfirmed(prisma, updated.id),
          );
          afterResponse("booking email", () =>
            emailBookingConfirmed(prisma, updated.id),
          );
          afterResponse("booking on the phone", () =>
            pushBookingConfirmed(prisma, updated.id),
          );
          afterResponse("invoice", () => issueInvoiceFor(prisma, updated.id));
        }
        if (input.status === "CANCELLED" && updated.status === "CANCELLED") {
          afterResponse("cancelled on the phone", () =>
            pushCancelled(prisma, updated.id),
          );
        }
        return ok({
          bookingNumber: updated.bookingNumber,
          status: updated.status,
          leadName: updated.leadName,
          leadEmail: updated.leadEmail,
          leadPhone: updated.leadPhone,
          totalAmount: Number(updated.totalAmount),
          updatedAt: updated.updatedAt.toISOString(),
          cancelledAt: updated.cancelledAt?.toISOString() ?? null,
          confirmedAt: updated.confirmedAt?.toISOString() ?? null,
        });
      } catch (e) {
        return ledgerError(e, "[admin/bookings/[bookingNumber] PATCH]");
      }
    },
  );
}

/** Cancel a booking. Safe to repeat: an already-cancelled booking returns as is. */
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ bookingNumber: string }> },
) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  const { prisma, admin } = guard;
  const { bookingNumber } = await params;
  const body = (await req.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  const noRefundReason = readNoRefundReason(body?.noRefundReason);
  if (noRefundReason === "invalid")
    return err("Say in 5 to 500 characters why no money goes back", 400);

  try {
    const updated = await prisma.$transaction(
      async (tx) => {
        const booking = await tx.booking.findUnique({
          where: { bookingNumber },
          select: { id: true, status: true },
        });
        if (!booking) throw new BookingRejected("Booking not found", 404);
        if (booking.status !== "CANCELLED") {
          if (!canAdminTransition(booking.status, "CANCELLED")) {
            throw new BookingRejected(
              `A ${booking.status.toLowerCase()} booking can't be cancelled`,
              409,
            );
          }
          const now = new Date();
          await guardPaidCancel(tx, booking.id, noRefundReason, admin.id, now);
          await releaseBooking(tx, booking.id, "CANCELLED", now);
        }
        return tx.booking.findUniqueOrThrow({
          where: { id: booking.id },
          select: {
            id: true,
            bookingNumber: true,
            status: true,
            cancelledAt: true,
            updatedAt: true,
          },
        });
      },
      { maxWait: 10000, timeout: 25000 },
    );
    afterResponse("cancelled on the phone", () =>
      pushCancelled(prisma, updated.id),
    );

    return ok({
      success: true,
      bookingNumber: updated.bookingNumber,
      status: updated.status,
      cancelledAt: (updated.cancelledAt ?? updated.updatedAt).toISOString(),
    });
  } catch (e) {
    return ledgerError(e, "[admin/bookings/[bookingNumber] DELETE]");
  }
}
