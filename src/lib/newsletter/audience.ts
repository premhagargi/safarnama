/**
 * Who a campaign goes to. Every segment starts from people who said yes
 * (EmailSubscriber.status = SUBSCRIBED); a booking is never taken as consent.
 */
import type { Prisma, PrismaClient } from "@prisma/client";

export const AUDIENCES = [
  { key: "all", label: "Everyone subscribed", hint: "Everyone who asked for our letters" },
  { key: "travelled", label: "Past travellers", hint: "Subscribers with a confirmed or completed booking" },
  { key: "not-travelled", label: "Yet to travel", hint: "Subscribers who haven't booked with us yet" },
] as const;

export type AudienceKey = (typeof AUDIENCES)[number]["key"];

export function isAudienceKey(v: unknown): v is AudienceKey {
  return typeof v === "string" && AUDIENCES.some((a) => a.key === v);
}

async function travellerUserIds(prisma: PrismaClient): Promise<string[]> {
  const rows = await prisma.booking.findMany({
    where: { status: { in: ["CONFIRMED", "COMPLETED"] } },
    select: { userId: true },
    distinct: ["userId"],
  });
  return rows.map((r) => r.userId);
}

export async function audienceWhere(prisma: PrismaClient, key: AudienceKey): Promise<Prisma.EmailSubscriberWhereInput> {
  const base: Prisma.EmailSubscriberWhereInput = { status: "SUBSCRIBED" };
  if (key === "all") return base;
  const ids = await travellerUserIds(prisma);
  if (key === "travelled") return { ...base, userId: { in: ids } };
  return { ...base, OR: [{ userId: null }, { userId: { notIn: ids } }] };
}

export async function audienceCounts(prisma: PrismaClient): Promise<Record<AudienceKey, number>> {
  const entries = await Promise.all(
    AUDIENCES.map(async (a) => [a.key, await prisma.emailSubscriber.count({ where: await audienceWhere(prisma, a.key) })] as const)
  );
  return Object.fromEntries(entries) as Record<AudienceKey, number>;
}
