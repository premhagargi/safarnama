/**
 * POST /api/admin/newsletters/dispatch   Start due scheduled newsletters and move running sends along.
 * The cron route does this on a timer; the CRM calls it when someone opens Newsletters,
 * so a schedule still goes out on time if the cron isn't set up yet.
 */
import { NextRequest } from "next/server";
import { ok, serverError } from "@/lib/api";
import { requireAdmin, publicErrorMessage } from "@/lib/admin/guard";
import { dispatchDue } from "@/lib/newsletter/dispatch";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function POST(req: NextRequest) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  try {
    return ok(await dispatchDue(guard.prisma, 5000));
  } catch (e) {
    console.error("[admin/newsletters/dispatch]", e);
    return serverError(publicErrorMessage(e, "Couldn't run scheduled sends"));
  }
}
