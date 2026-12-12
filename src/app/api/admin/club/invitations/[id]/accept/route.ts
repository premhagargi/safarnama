/**
 * POST /api/admin/club/invitations/[id]/accept
 *
 * Approves a Club Invitation request:
 *   - Updates inquiry status to APPROVED
 *   - Assigns a permanent Founding Member Pass Serial (e.g. OXD-FC-8491)
 *   - Provisions / syncs the member record in the ledger
 *   - Auto-dispatches the sharp, branded luxury confirmation email with the official logo
 */
import { NextRequest } from "next/server";
import crypto from "crypto";
import { getPrisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin/guard";
import { ok, err, notFound, serverError } from "@/lib/api";
import { sendClubInvitationApprovedEmail } from "@/lib/email";
import { normalizePhoneNumber } from "@/lib/phone";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const guard = await requireAdmin(req);
    if (!guard.ok) return guard.response;
    const auth = { sub: guard.admin.id, role: guard.admin.role };

    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    const inquiry = await prisma.inquiry.findUnique({
      where: { id },
    });

    if (!inquiry) return notFound("Invitation request not found");

    const body = (await req.json().catch(() => ({}))) ?? {};
    const payload = (inquiry.payload as Record<string, unknown>) || {};

    const targetEmail = String(
      (typeof body.email === "string" && body.email) ||
      inquiry.email ||
      (payload.email as string) ||
      ""
    ).trim().toLowerCase();
    if (targetEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(targetEmail)) {
      return err("That email address doesn't look right.", 400, "INVALID_EMAIL");
    }

    const existingPass = payload.passSerial as string | undefined;
    // Approving twice (double click, retry) must not email the guest a second pass.
    if (inquiry.status === "APPROVED" && existingPass && body.resendEmail !== true) {
      return ok({
        success: true,
        inquiryId: inquiry.id,
        name: inquiry.name,
        status: inquiry.status,
        passSerial: existingPass,
        emailSent: false,
        alreadyApproved: true,
        recipientEmail: inquiry.email,
      });
    }
    // 6 random characters: the old 4-digit serials could collide after a few thousand members.
    const passSerial =
      existingPass || `OXD-FC-${crypto.randomBytes(4).toString("hex").slice(0, 6).toUpperCase()}`;

    const updatedPayload = {
      ...payload,
      passSerial,
      approvedAt: new Date().toISOString(),
      approvedBy: auth.sub,
    };

    // Update the inquiry
    const updated = await prisma.inquiry.update({
      where: { id },
      data: {
        status: "APPROVED",
        email: targetEmail || inquiry.email,
        adminNotes: body.adminNotes ?? inquiry.adminNotes,
        payload: updatedPayload,
      },
    });

    // Sync / create ExplorerSubmission so phone lookup directly identifies member
    const phoneToNormalize = inquiry.phone || (payload.whatsapp as string) || "";
    if (phoneToNormalize) {
      const pResult = normalizePhoneNumber(phoneToNormalize);
      const normalized = pResult.isValid ? pResult.normalized : phoneToNormalize;

      const existingSubmission = await prisma.explorerSubmission.findFirst({
        where: { normalizedPhone: normalized },
      });

      if (!existingSubmission) {
        await prisma.explorerSubmission.create({
          data: {
            fullName: inquiry.name,
            email: targetEmail || `${inquiry.name.toLowerCase().replace(/[^a-z0-9]/g, "") || "member"}@onexdestiny.com`,
            rawPhone: inquiry.phone || normalized,
            normalizedPhone: normalized,
            passSerial,
            campaignId: "founding-explorer-2026",
            revealedDestination: (payload.destinationWishlist as string) || "Spiti & High Passes",
          },
        }).catch((e) => console.warn("[club/invitations/accept] submission sync note:", e));
      }
    }

    // Auto-send sharp, luxury branded confirmation email with logo
    let emailSent = false;
    if (targetEmail && body.sendEmail !== false) {
      try {
        await sendClubInvitationApprovedEmail({
          to: targetEmail,
          name: inquiry.name,
          passNumber: passSerial,
          city: (payload.city as string) || undefined,
          wishlist: (payload.destinationWishlist as string) || undefined,
        });
        emailSent = true;
      } catch (mailErr) {
        console.error("[club/invitations/accept] email dispatch error:", mailErr);
      }
    }

    return ok({
      success: true,
      inquiryId: updated.id,
      name: updated.name,
      status: updated.status,
      passSerial,
      emailSent,
      recipientEmail: targetEmail || null,
    });
  } catch (e) {
    console.error("[admin/club/invitations/[id]/accept POST]", e);
    return serverError();
  }
}
