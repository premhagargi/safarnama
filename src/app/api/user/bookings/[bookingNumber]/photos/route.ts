/**
 * PATCH /api/user/bookings/:bookingNumber/photos   { allowed: boolean }
 * The lead guest's answer on whether photos of them from the trip can appear in
 * our posts. Theirs to change any time; the host sees the latest answer.
 * The booking must be theirs: by account, or by the email their sign-in proved.
 */
import { NextRequest } from "next/server";
import type { Prisma } from "@prisma/client";
import { getAuthFromRequest } from "@/lib/auth";
import { getPrisma } from "@/lib/prisma";
import { err, notFound, ok, serverError, unauthorized } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ bookingNumber: string }> }) {
  const auth = getAuthFromRequest(req);
  if (!auth) return unauthorized();
  const prisma = getPrisma();
  if (!prisma) return serverError("Database not configured");
  const body = (await req.json().catch(() => null)) as { allowed?: unknown } | null;
  if (typeof body?.allowed !== "boolean") return err("Say yes or no.", 400, "INVALID");
  const allowed = body.allowed;
  try {
    const bookingNumber = decodeURIComponent((await params).bookingNumber);
    const user = await prisma.user.findUnique({ where: { id: auth.sub }, select: { email: true } });
    if (!user) return unauthorized("User not found");
    const owners: Prisma.BookingWhereInput[] = [{ userId: auth.sub }];
    if (user.email) owners.push({ leadEmail: user.email.toLowerCase() });
    const booking = await prisma.booking.findFirst({ where: { bookingNumber, OR: owners }, select: { bookingNumber: true } });
    if (!booking) return notFound("Booking");

    const record = await prisma.inquiry.findFirst({ where: { kind: "TRIP", subject: booking.bookingNumber }, select: { id: true, payload: true } });
    if (!record) return err("We couldn't find this booking's details. Write to us and we'll note it.", 409, "NO_RECORD");
    const payload = { ...((record.payload ?? {}) as Record<string, unknown>), photoConsent: allowed, photoConsentAt: new Date().toISOString() };
    await prisma.inquiry.update({ where: { id: record.id }, data: { payload: payload as Prisma.InputJsonValue } });
    return ok({ photoConsent: allowed });
  } catch (e) {
    console.error("[user/bookings/photos]", e);
    return serverError();
  }
}
