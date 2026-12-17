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
import { readDocsToken } from "@/lib/documents/link";
import { checkDetails, MAX_FILE_BYTES, sniffFile } from "@/lib/documents/rules";
import { canCollect, findDocBooking, saveDocument, tripOf } from "@/lib/documents/service";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  try {
    if (!checkRateLimit(`documents:${getClientIp(req)}`, 30, 10 * 60_000).allowed) {
      return err("Too many tries. Wait a few minutes and try again.", 429);
    }
    const bookingNumber = readDocsToken((await params).token);
    if (!bookingNumber) return err("This link has expired or isn't complete.", 401, "BAD_LINK");
    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");
    if (!piiReady()) return err("We can't accept documents just now. Please try again later.", 503, "NOT_READY");

    const booking = await findDocBooking(prisma, bookingNumber);
    if (!booking || !canCollect(booking)) return err("This booking isn't taking documents any more.", 409, "CLOSED");

    const form = await req.formData().catch(() => null);
    if (!form) return err("We couldn't read that. Try again with a smaller file.", 400);
    const index = Number(form.get("traveller"));
    if (!Number.isInteger(index) || index < 0 || index >= booking.travellers) return err("Unknown traveller.", 400);

    const trip = tripOf(booking);
    const checked = checkDetails(Object.fromEntries(form.entries()), { passportOnly: trip.passportOnly, end: trip.dates!.end, today: indiaDay() });
    if (!checked.ok) return err(checked.message, 400, `FIELD_${checked.field}`);
    if (form.get("consent") !== "yes") return err("Please tick the box so we can keep this.", 400, "FIELD_consent");

    const upload = form.get("file");
    if (!(upload instanceof File) || !upload.size) return err("Add a photo or scan of the document.", 400, "FIELD_file");
    if (upload.size > MAX_FILE_BYTES) return err("That file is over 3.5 MB. Choose a smaller one.", 413, "FIELD_file");
    const bytes = Buffer.from(await upload.arrayBuffer());
    const mime = sniffFile(bytes);
    if (!mime) return err("Use a JPG, PNG or PDF.", 400, "FIELD_file");

    const result = await saveDocument(prisma, booking, index, checked.details, { bytes, mime });
    if (result === "locked") return err("We've already checked this one. Ask us if it needs changing.", 409, "LOCKED");
    return ok({ saved: true }, 201);
  } catch (e) {
    // Only the kind of error is logged: its message could quote what was sent.
    console.error("[documents:POST]", e instanceof Error ? e.name : "unknown");
    return serverError();
  }
}
