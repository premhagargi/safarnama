/**
 * GET /api/admin/whatsapp   How WhatsApp is set up, for Settings.
 * Says which settings are missing by name, never their values.
 */
import { NextRequest } from "next/server";
import { requireAdmin, publicErrorMessage } from "@/lib/admin/guard";
import { ok, serverError } from "@/lib/api";
import { maskPhone, testNumbers, whatsappMode } from "@/lib/whatsapp/config";
import { TEMPLATES } from "@/lib/whatsapp/templates";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  const { prisma } = guard;

  const mode = whatsappMode();
  const missing = [
    !process.env.WHATSAPP_ACCESS_TOKEN && "WHATSAPP_ACCESS_TOKEN",
    !process.env.WHATSAPP_PHONE_NUMBER_ID && "WHATSAPP_PHONE_NUMBER_ID",
    !process.env.WHATSAPP_APP_SECRET && "WHATSAPP_APP_SECRET",
    !process.env.WHATSAPP_VERIFY_TOKEN && "WHATSAPP_VERIFY_TOKEN",
    mode !== "live" && testNumbers().length === 0 && "WHATSAPP_TEST_NUMBERS",
    !process.env.CRON_SECRET && "CRON_SECRET",
  ].filter(Boolean) as string[];

  let last7: Record<string, number> = {};
  let optedIn = 0;
  let tablesReady = true;
  try {
    const since = new Date(Date.now() - 7 * 86_400_000);
    const grouped = await prisma.whatsAppMessage.groupBy({ by: ["status"], where: { createdAt: { gte: since } }, _count: true });
    last7 = Object.fromEntries(grouped.map((g) => [g.status, g._count]));
    optedIn = await prisma.whatsAppContact.count({ where: { optedInAt: { not: null } } });
  } catch (e) {
    if ((e as { code?: string })?.code === "P2021") tablesReady = false;
    else {
      console.error("[admin/whatsapp GET]", e);
      return serverError(publicErrorMessage(e, "Couldn't read the WhatsApp setup."));
    }
  }

  // The address this CRM is served from is the one Meta and the scheduler can reach.
  const origin = req.nextUrl.origin;
  return ok({
    mode,
    tablesReady,
    missing,
    testNumbers: testNumbers().map((n, index) => ({ index, label: maskPhone(n) })),
    webhookUrl: `${origin}/api/webhooks/whatsapp/`,
    reminderUrl: `${origin}/api/cron/whatsapp/`,
    templates: Object.values(TEMPLATES).map((t) => ({ name: t.name, label: t.label, body: t.body, params: t.params })),
    last7Days: last7,
    optedIn,
  });
}
