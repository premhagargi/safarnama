/**
 * GET /api/documents/:token/visa/:index   The approved visa, for the guest to
 * download and carry. Only the visa itself, never the photo they sent.
 */
import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { getAuthFromRequest } from "@/lib/auth";
import { err, notFound, serverError } from "@/lib/api";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { piiReady } from "@/lib/pii";
import { readDocsToken } from "@/lib/documents/link";
import { findDocBooking } from "@/lib/documents/service";
import { isBookingOwner } from "@/lib/documents/service";
import { readVisaFile } from "@/lib/visas/service";

export const dynamic = "force-dynamic";

const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "application/pdf": "pdf" };

export async function GET(req: NextRequest, { params }: { params: Promise<{ token: string; index: string }> }) {
  try {
    if (!checkRateLimit(`visa-get:${getClientIp(req)}`, 30, 10 * 60_000).allowed) return err("Too many tries. Wait a few minutes.", 429);
    const p = await params;
    const bookingNumber = readDocsToken(p.token);
    if (!bookingNumber) return err("This link has expired or isn't complete.", 401, "BAD_LINK");
    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");
    if (!piiReady()) return err("Not available just now.", 503, "NOT_READY");
    const booking = await findDocBooking(prisma, bookingNumber);
    if (!booking) return notFound("Booking");
    if (!isBookingOwner(booking, getAuthFromRequest(req))) return err("Sign in to the account that made this booking.", 401, "SIGN_IN");
    const index = Number(p.index);
    const visa = await prisma.travellerVisa.findUnique({ where: { bookingId_travellerIndex: { bookingId: booking.id, travellerIndex: index } } });
    if (!visa || visa.purgedAt || visa.status !== "APPROVED") return notFound("Visa");
    const file = await readVisaFile(prisma, visa, "VISA");
    if (!file) return notFound("Visa");
    return new NextResponse(new Uint8Array(file.bytes), {
      headers: {
        "Content-Type": file.mime,
        "Content-Disposition": `attachment; filename="visa-traveller-${index + 1}.${EXT[file.mime] ?? "bin"}"`,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "no-referrer",
      },
    });
  } catch (e) {
    console.error("[documents/visa:GET]", e instanceof Error ? e.name : "unknown");
    return serverError();
  }
}
