/** GET /api/admin/newsletters/audience   How many subscribed readers each audience reaches, and the send mode. */
import { NextRequest } from "next/server";
import { ok, serverError } from "@/lib/api";
import { requireAdmin, publicErrorMessage } from "@/lib/admin/guard";
import { AUDIENCES, audienceCounts } from "@/lib/newsletter/audience";
import { sendMode, testInbox } from "@/lib/newsletter/provider";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  try {
    const counts = await audienceCounts(guard.prisma);
    return ok({
      audiences: AUDIENCES.map((a) => ({ ...a, count: counts[a.key] })),
      mode: sendMode(),
      testInbox: testInbox(),
      webhookConfigured: Boolean(process.env.RESEND_WEBHOOK_SECRET),
    });
  } catch (e) {
    console.error("[admin/newsletters/audience]", e);
    return serverError(publicErrorMessage(e, "Couldn't count the audience"));
  }
}
