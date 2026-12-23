/**
 * POST /api/documents/:token/visa   Multipart: traveller, file, consent.
 * Trips where we apply (TEAM) take the traveller's photo; trips where the guest
 * applies (GUEST) take the approved visa. Nothing stored is sent back here.
 */
import { NextRequest } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { getAuthFromRequest } from "@/lib/auth";
import { err, ok, serverError } from "@/lib/api";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { piiReady } from "@/lib/pii";
import { bookingRefOf } from "@/lib/documents/link";
import { MAX_FILE_BYTES, sniffFile } from "@/lib/documents/rules";
import { canCollect, findDocBooking } from "@/lib/documents/service";
import { isBookingOwner } from "@/lib/documents/service";
import { uploadWindow, windowError } from "@/lib/documents/window";
import { afterResponse } from "@/lib/whatsapp/outbox";
import { emailTeamDocumentsIn } from "@/lib/mail/journey";
import { saveVisaFile, visaFor, visaRuleOf } from "@/lib/visas/service";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  try {
    if (!checkRateLimit(`visa:${getClientIp(req)}`, 30, 10 * 60_000).allowed) return err("Too many tries. Wait a few minutes and try again.", 429);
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
    const rule = visaRuleOf(booking);
    if (!rule || rule.route === "NONE") return err("This trip doesn't need a visa from us.", 400);

    const form = await req.formData().catch(() => null);
    if (!form) return err("We couldn't read that. Try again with a smaller file.", 400);
    const index = Number(form.get("traveller"));
    if (!Number.isInteger(index) || index < 0 || index >= booking.travellers) return err("Unknown traveller.", 400);
    if (form.get("consent") !== "yes") return err("Please tick the box so we can keep this.", 400, "FIELD_consent");

    const upload = form.get("file");
    if (!(upload instanceof File) || !upload.size) return err(rule.route === "TEAM" ? "Add a photo." : "Add the approved visa.", 400, "FIELD_file");
    if (upload.size > MAX_FILE_BYTES) return err("That file is over 3.5 MB. Choose a smaller one.", 413, "FIELD_file");
    const bytes = Buffer.from(await upload.arrayBuffer());
    const mime = sniffFile(bytes);
    if (!mime) return err("Use a JPG, PNG or PDF.", 400, "FIELD_file");
    if (rule.route === "TEAM" && mime === "application/pdf") return err("The photo needs to be a JPG or PNG.", 400, "FIELD_file");

    const visa = await visaFor(prisma, booking, index);
    if (visa.status === "APPROVED" || (rule.route === "TEAM" && visa.status === "APPLIED")) {
      return err(visa.status === "APPROVED" ? "This visa is already approved. Write to us if something needs changing." : "We've already applied with this photo. Write to us if it needs changing.", 409, "LOCKED");
    }
    await saveVisaFile(prisma, visa, rule.route === "TEAM" ? "PHOTO" : "VISA", { bytes, mime });
    await prisma.travellerVisa.update({ where: { id: visa.id }, data: { status: "SUBMITTED", note: null } });
    // Everything is in now: tell the team there's checking to do.
    afterResponse("documents in", async () => {
      if ((await uploadWindow(prisma, booking)).state === "done") await emailTeamDocumentsIn(prisma, booking);
    });
    return ok({ saved: true }, 201);
  } catch (e) {
    console.error("[documents/visa:POST]", e instanceof Error ? e.name : "unknown");
    return serverError();
  }
}
