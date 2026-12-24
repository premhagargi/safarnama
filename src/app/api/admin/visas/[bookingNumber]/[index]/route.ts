/**
 * One traveller's visa, for the team. Every action and every file opened is
 * written to the access log before anything is returned.
 *
 * GET   ?kind=PHOTO|VISA  Open the guest's photo or the visa.
 * PATCH { action: "applied" }               We've applied (TEAM trips).
 *       { action: "approve", validUntil? }  The guest's own visa looks right (GUEST trips).
 *       { action: "reject", note }          Refused, or the guest's copy needs redoing.
 * POST  multipart { file, validUntil? }     Upload the approved visa (TEAM trips).
 */
import { afterResponse } from "@/lib/whatsapp/outbox";
import { emailSentBack, emailVisaReady } from "@/lib/mail/journey";
import { pushSentBack, pushVisaReady } from "@/lib/push/events";
import { NextRequest, NextResponse } from "next/server";
import { publicErrorMessage, requireAdmin } from "@/lib/admin/guard";
import { err, notFound, ok, serverError } from "@/lib/api";
import { piiReady } from "@/lib/pii";
import { MAX_FILE_BYTES, sniffFile } from "@/lib/documents/rules";
import { findDocBooking, logAccess } from "@/lib/documents/service";
import { realDay } from "@/lib/passports/rules";
import { hasVisaFile, readVisaFile, saveVisaFile, visaFor, visaRuleOf } from "@/lib/visas/service";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

type Ctx = { params: Promise<{ bookingNumber: string; index: string }> };
const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "application/pdf": "pdf" };

async function load(req: NextRequest, ctx: Ctx) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return { response: guard.response };
  if (!piiReady()) return { response: err("PII_KEY isn't set on this server.", 503, "NOT_READY") };
  const p = await ctx.params;
  const booking = await findDocBooking(guard.prisma, p.bookingNumber);
  if (!booking) return { response: notFound("Booking") };
  const index = Number(p.index);
  if (!Number.isInteger(index) || index < 0 || index >= booking.travellers) return { response: err("Unknown traveller.", 400) };
  const rule = visaRuleOf(booking);
  if (!rule || rule.route === "NONE") return { response: err("This trip doesn't need a visa.", 400) };
  const visa = await visaFor(guard.prisma, booking, index);
  if (visa.purgedAt) return { response: err("This visa has been deleted on schedule.", 410) };
  return { ...guard, booking, rule, visa };
}

export async function GET(req: NextRequest, ctx: Ctx) {
  try {
    const f = await load(req, ctx);
    if ("response" in f && f.response) return f.response;
    const { prisma, admin, booking, visa } = f as Exclude<typeof f, { response: unknown }>;
    const kind = req.nextUrl.searchParams.get("kind") === "PHOTO" ? "PHOTO" : "VISA";
    const file = await readVisaFile(prisma, visa, kind);
    if (!file) return notFound("File");
    await logAccess(prisma, { action: kind === "PHOTO" ? "VISA_PHOTO" : "VISA_FILE", bookingId: booking.id, documentId: visa.id, adminId: admin.id, adminEmail: admin.email });
    return new NextResponse(new Uint8Array(file.bytes), {
      headers: {
        "Content-Type": file.mime,
        "Content-Disposition": `inline; filename="${kind === "PHOTO" ? "visa-photo" : "visa"}-${visa.travellerIndex + 1}.${EXT[file.mime] ?? "bin"}"`,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (e) {
    console.error("[admin/visas:GET]", e instanceof Error ? e.name : "unknown");
    return serverError(publicErrorMessage(e, "Couldn't open the file"));
  }
}

export async function PATCH(req: NextRequest, ctx: Ctx) {
  try {
    const f = await load(req, ctx);
    if ("response" in f && f.response) return f.response;
    const { prisma, admin, booking, rule, visa } = f as Exclude<typeof f, { response: unknown }>;
    const body = (await req.json().catch(() => ({}))) as { action?: unknown; note?: unknown; validUntil?: unknown };
    const note = typeof body.note === "string" ? body.note.trim().slice(0, 200) : "";
    const validUntil = typeof body.validUntil === "string" && realDay(body.validUntil) ? body.validUntil : null;

    let data: { status: "APPLIED" | "APPROVED" | "REJECTED"; note: string | null; validUntil?: string | null };
    if (body.action === "applied") {
      if (rule.route !== "TEAM") return err("The guest applies for this one themselves.", 400);
      if (!(await hasVisaFile(prisma, visa.id, "PHOTO"))) return err("Wait for the guest's photo first.", 409);
      data = { status: "APPLIED", note: null };
    } else if (body.action === "approve") {
      if (rule.route !== "GUEST") return err("Upload the approved visa instead.", 400);
      if (!(await hasVisaFile(prisma, visa.id, "VISA"))) return err("The guest hasn't uploaded their visa yet.", 409);
      data = { status: "APPROVED", note: null, validUntil };
    } else if (body.action === "reject") {
      if (!note) return err("Say what's wrong, so the guest can fix it.", 400);
      data = { status: "REJECTED", note };
    } else {
      return err("Unknown action.", 400);
    }
    await prisma.travellerVisa.update({ where: { id: visa.id }, data });
    await logAccess(prisma, { action: `VISA_${data.status}` as const, bookingId: booking.id, documentId: visa.id, adminId: admin.id, adminEmail: admin.email });
    if (data.status === "REJECTED") {
      const reason = data.note ?? "";
      afterResponse("visa sent back email", () => emailSentBack(prisma, booking.id, visa.travellerIndex, "visa", reason, `${visa.id}:${Date.now()}`));
      afterResponse("visa sent back on the phone", () => pushSentBack(prisma, booking.id, visa.travellerIndex, "visa", `${visa.id}:${Date.now()}`));
    }
    return ok({ status: data.status });
  } catch (e) {
    console.error("[admin/visas:PATCH]", e instanceof Error ? e.name : "unknown");
    return serverError(publicErrorMessage(e, "That didn't go through"));
  }
}

export async function POST(req: NextRequest, ctx: Ctx) {
  try {
    const f = await load(req, ctx);
    if ("response" in f && f.response) return f.response;
    const { prisma, admin, booking, rule, visa } = f as Exclude<typeof f, { response: unknown }>;
    if (rule.route !== "TEAM") return err("The guest uploads their own visa for this trip.", 400);
    const form = await req.formData().catch(() => null);
    const upload = form?.get("file");
    if (!(upload instanceof File) || !upload.size) return err("Choose the visa file.", 400);
    if (upload.size > MAX_FILE_BYTES) return err("That file is over 3.5 MB.", 413);
    const bytes = Buffer.from(await upload.arrayBuffer());
    const mime = sniffFile(bytes);
    if (!mime) return err("Use a PDF, JPG or PNG.", 400);
    const raw = form?.get("validUntil");
    const validUntil = typeof raw === "string" && realDay(raw) ? raw : null;
    await saveVisaFile(prisma, visa, "VISA", { bytes, mime });
    await prisma.travellerVisa.update({ where: { id: visa.id }, data: { status: "APPROVED", note: null, validUntil } });
    await logAccess(prisma, { action: "VISA_UPLOAD", bookingId: booking.id, documentId: visa.id, adminId: admin.id, adminEmail: admin.email });
    afterResponse("visa ready email", () => emailVisaReady(prisma, booking.id, visa.travellerIndex, `${visa.id}:${Date.now()}`));
    afterResponse("visa ready on the phone", () => pushVisaReady(prisma, booking.id, visa.travellerIndex, `${visa.id}:${Date.now()}`));
    return ok({ status: "APPROVED" }, 201);
  } catch (e) {
    console.error("[admin/visas:POST]", e instanceof Error ? e.name : "unknown");
    return serverError(publicErrorMessage(e, "The upload didn't go through"));
  }
}
