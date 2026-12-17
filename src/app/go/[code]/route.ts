/**
 * GET /go/<code>   A campaign link. Counts the click and sends the visitor on.
 *
 * Archived links keep working, because posters and old posts still point at
 * them. An unknown code, or a database problem, goes to the home page.
 */
import { after, NextRequest, NextResponse } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { isMissingTable } from "@/lib/idempotency";
import { cleanDestination, withUtms } from "@/lib/campaign-sources";
import { indiaDay, isBot } from "@/lib/attribution";

export const dynamic = "force-dynamic";

function send(path: string) {
  // A path, not a full address, so it works on whichever domain the visitor used.
  return new NextResponse(null, { status: 302, headers: { Location: path, "Cache-Control": "no-store" } });
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  try {
    const code = (await params).code.toLowerCase();
    const prisma = getPrisma();
    if (!prisma || !/^[a-z0-9]{4,12}$/.test(code)) return send("/");
    const link = await prisma.campaignLink.findUnique({ where: { code } });
    const path = cleanDestination(link?.path);
    if (!link || !path) return send("/");

    const prefetch = /prefetch|prerender/i.test(`${req.headers.get("purpose") ?? ""} ${req.headers.get("sec-purpose") ?? ""}`);
    if (req.method === "GET" && !prefetch && !isBot(req.headers.get("user-agent"))) {
      const day = indiaDay();
      const count = () =>
        prisma.linkClickDay
          .upsert({
            where: { linkId_day: { linkId: link.id, day } },
            create: { linkId: link.id, day, clicks: 1 },
            update: { clicks: { increment: 1 } },
          })
          .catch((e) => console.error("[go] click not counted", e));
      try {
        after(count);
      } catch {
        await count(); // outside a request, as in tests
      }
    }
    return send(withUtms(path, link));
  } catch (e) {
    if (!isMissingTable(e)) console.error("[go]", e);
    return send("/");
  }
}
