/**
 * POST /api/documents/:token   One traveller's document, from the private link.
 * Multipart form. Nothing already stored is ever sent back through this link.
 */
import { NextRequest } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { indiaDay } from "@/lib/attribution";
import { err, ok, serverError } from "@/lib/api";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { piiReady } from "@/lib/pii";
import { bookingRefOf } from "@/lib/documents/link";
import { checkDetails, MAX_FILE_BYTES, sniffFile } from "@/lib/documents/rules";
import { canCollect, findDocBooking, saveDocument, tripOf } from "@/lib/documents/service";
import { isBookingOwner } from "@/lib/documents/service";
import { uploadWindow, windowError } from "@/lib/documents/window";
import { afterResponse } from "@/lib/whatsapp/outbox";
import { emailTeamDocumentsIn } from "@/lib/mail/journey";
import { getAuthFromRequest } from "@/lib/auth";
import { markPassportUsed, readPassport } from "@/lib/passports/service";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  try {
    if (!checkRateLimit(`documents:${getClientIp(req)}`, 30, 10 * 60_000).allowed) {
      return err("Too many tries. Wait a few minutes and try again.", 429);
    }
    const bookingNumber = bookingRefOf((await params).token);
    if (!bookingNumber) return err("This link has expired or isn't complete.", 401, "BAD_LINK");
    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");
    if (!piiReady()) return err("We can't accept documents just now. Please try again later.", 503, "NOT_READY");

    const booking = await findDocBooking(prisma, bookingNumber);
    if (!booking || !canCollect(booking)) return err("This booking isn't taking documents any more.", 409, "CLOSED");
    if (!isBookingOwner(booking, getAuthFromRequest(req))) return err("Sign in to the account that made this booking.", 401, "SIGN_IN");
    const win = await uploadWindow(prisma, booking);
    if (win.state !== "open") {
      const w = windowError(win);
      return err(w.message, 409, w.code);
    }

    const form = await req.formData().catch(() => null);
    if (!form) return err("We couldn't read that. Try again with a smaller file.", 400);
    const index = Number(form.get("traveller"));
    if (!Number.isInteger(index) || index < 0 || index >= booking.travellers) return err("Unknown traveller.", 400);

    const trip = tripOf(booking);
    const fields = Object.fromEntries(form.entries()) as Record<string, unknown>;

    // "Use my saved passport": the number comes from the guest's own saved passport,
    // so it never has to pass through the browser. Only for the booking's own account.
    const savedId = typeof fields.savedPassport === "string" ? fields.savedPassport : "";
    let usedSaved: string | null = null;
    if (savedId && !String(fields.number ?? "").trim()) {
      const auth = getAuthFromRequest(req);
      if (!auth || auth.sub !== booking.userId) return err("Sign in to the account that made this booking to use a saved passport.", 401, "FIELD_number");
      const saved = await prisma.savedPassport.findFirst({ where: { travellerId: savedId, userId: auth.sub } });
      if (!saved) return err("That saved passport isn't there any more. Type the number instead.", 400, "FIELD_number");
      fields.number = readPassport(saved).number;
      usedSaved = saved.id;
    }

    const checked = checkDetails(fields, { passportOnly: trip.passportOnly, end: trip.dates!.end, today: indiaDay() });
    if (!checked.ok) return err(checked.message, 400, `FIELD_${checked.field}`);
    if (fields.consent !== "yes") return err("Please tick the box so we can keep this.", 400, "FIELD_consent");

    const upload = form.get("file");
    if (!(upload instanceof File) || !upload.size) return err("Add a photo or scan of the document.", 400, "FIELD_file");
    if (upload.size > MAX_FILE_BYTES) return err("That file is over 3.5 MB. Choose a smaller one.", 413, "FIELD_file");
    const bytes = Buffer.from(await upload.arrayBuffer());
    const mime = sniffFile(bytes);
    if (!mime) return err("Use a JPG, PNG or PDF.", 400, "FIELD_file");

    const result = await saveDocument(prisma, booking, index, checked.details, { bytes, mime });
    if (result === "locked") return err("We've already checked this one. Ask us if it needs changing.", 409, "LOCKED");
    if (usedSaved) await markPassportUsed(prisma, usedSaved).catch(() => null);
    // Everything is in now: tell the team there's checking to do.
    afterResponse("documents in", async () => {
      if ((await uploadWindow(prisma, booking)).state === "done") await emailTeamDocumentsIn(prisma, booking);
    });
    return ok({ saved: true }, 201);
  } catch (e) {
    // Only the kind of error is logged: its message could quote what was sent.
    console.error("[documents:POST]", e instanceof Error ? e.name : "unknown");
    return serverError();
  }
}
