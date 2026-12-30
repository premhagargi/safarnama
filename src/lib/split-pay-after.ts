/** What happens once a split booking's first share confirms it: the same as a full payment. */
import type { PrismaClient } from "@prisma/client";
import { afterResponse, notifyBookingConfirmed } from "@/lib/whatsapp/outbox";
import { emailBookingConfirmed } from "@/lib/mail/journey";
import { pushBookingConfirmed } from "@/lib/push/events";
import { issueInvoiceFor } from "@/lib/invoice/issue";

export function afterConfirmed(prisma: PrismaClient, bookingId: string) {
  afterResponse("booking confirmed", () => notifyBookingConfirmed(prisma, bookingId));
  afterResponse("booking email", () => emailBookingConfirmed(prisma, bookingId));
  afterResponse("booking on the phone", () => pushBookingConfirmed(prisma, bookingId));
  afterResponse("invoice", () => issueInvoiceFor(prisma, bookingId));
}
