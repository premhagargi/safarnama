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
import { getPrisma } from "@/lib/prisma";
import { getAuthFromRequest } from "@/lib/auth";
import { ok, err, notFound, unauthorized, forbidden, serverError } from "@/lib/api";
import { sendClubInvitationApprovedEmail } from "@/lib/email";
import { normalizePhoneNumber } from "@/lib/phone";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const auth = getAuthFromRequest(req);
    if (!auth) return unauthorized();
    if (auth.role !== "ADMIN" && auth.role !== "SUPER_ADMIN") return forbidden();

    const prisma = getPrisma();
    if (!prisma) return serverError("Database not configured");

    const inquiry = await prisma.inquiry.findUnique({
      where: { id },
    });

    if (!inquiry) return notFound("Invitation request not found");

    const body = await req.json().catch(() => ({}));
    const payload = (inquiry.payload as Record<string, unknown>) || {};

    const targetEmail = (
      body.email ||
      inquiry.email ||
      (payload.email as string) ||
      ""
    ).trim();

    const existingPass = payload.passSerial as string | undefined;
    const passSerial =
      existingPass ||
      `OXD-FC-${Math.floor(1000 + Math.random() * 9000)}`;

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
