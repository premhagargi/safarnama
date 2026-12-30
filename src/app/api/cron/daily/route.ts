/**
 * GET /api/cron/daily   Once a day (vercel.json): delete expired documents and saved
 * passports that have expired or gone unused for a year, ask for
 * missing ones, send review emails and clear old visits and contacts.
 * Needs `Authorization: Bearer $CRON_SECRET`, which Vercel Cron sends by itself.
 */
import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { getPrisma } from "@/lib/prisma";
import { indiaDay, purgeOldVisits } from "@/lib/attribution";
import { runReviewRequests } from "@/lib/reviews/requests";
import { purgeDocuments } from "@/lib/documents/service";
import { runDocumentRequests } from "@/lib/documents/requests";
import { retryFailedEmails } from "@/lib/mail/outbox";
import { runBeforeYouFly } from "@/lib/mail/journey";
import { runLooked } from "@/lib/push/looked";
import { runReminders } from "@/lib/push/reminders";
import { tidyPush } from "@/lib/push/send";
import { purgeOldContacts } from "@/lib/retention";
import { purgeSavedPassports } from "@/lib/passports/service";
import { purgeVisas } from "@/lib/visas/service";
import { dispatchDue } from "@/lib/newsletter/dispatch";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function authorised(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const given = Buffer.from(req.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && crypto.timingSafeEqual(given, expected);
}

export async function GET(req: NextRequest) {
  if (!authorised(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const prisma = getPrisma();
  if (!prisma) return NextResponse.json({ error: "Database not configured" }, { status: 503 });
  // One failing job doesn't stop the others, but the run still reports it.
  // Reviews get a smaller share of the minute now that documents need some too.
  const jobs = await Promise.allSettled([
    purgeDocuments(prisma),
    runDocumentRequests(prisma),
    runReviewRequests(prisma, 30_000),
    purgeOldVisits(prisma),
    purgeOldContacts(prisma),
    purgeSavedPassports(prisma, indiaDay()),
    purgeVisas(prisma).catch((e: { code?: string }) => (e?.code === "P2021" ? 0 : Promise.reject(e))),
    retryFailedEmails(prisma),
    runBeforeYouFly(prisma, indiaDay()),
  ]);
  // After the emails, so the phone knows which ones went today and stays quiet about the same thing.
  const [waiting, reminders, looked] = await Promise.allSettled([tidyPush(prisma), runReminders(prisma, indiaDay()), runLooked(prisma)]);
  jobs.push(waiting as never, reminders as never, looked as never);
  // Scheduled newsletters start here too, so they go out at least once a day even with no other scheduler
  // (.github/workflows/cron.yml calls /api/cron/newsletters every 30 minutes once CRON_SECRET is set there).
  const newsletters = await Promise.allSettled([dispatchDue(prisma, 10_000)]);
  if (newsletters[0].status === "rejected") console.error("[cron/daily] newsletters", newsletters[0].reason);
  const value = (r: PromiseSettledResult<unknown>) => (r.status === "fulfilled" ? r.value : null);
  for (const r of jobs) if (r.status === "rejected") console.error("[cron/daily]", r.reason);
  const [documentsDeleted, documentRequests, reviewRequests, oldVisitsCleared, oldContactsCleared, savedPassportsDeleted, visasDeleted, emails, beforeYouFly] = jobs.map((r) => (r.status === "fulfilled" ? r.value : "failed"));
  return NextResponse.json(
    { documentsDeleted, documentRequests, reviewRequests, oldVisitsCleared, oldContactsCleared, savedPassportsDeleted, visasDeleted, emails, beforeYouFly, phones: { waiting: value(waiting), reminders: value(reminders), looked: value(looked) }, newsletters: value(newsletters[0]) },
    { status: jobs.some((r) => r.status === "rejected") ? 500 : 200 }
  );
}
