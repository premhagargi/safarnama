/**
 * Where customers are waiting on the team: feeds the dashboard's waiting panel
 * and the sidebar counts. Reads only open work, so it stays cheap.
 */
import type { PrismaClient } from "@prisma/client";
import type { ServiceHealth } from "./contracts";
import { computeTicketSla } from "./sla";

const OPEN = ["OPEN", "IN_PROGRESS", "WAITING_ON_CUSTOMER"] as const;
const MESSAGE_SELECT = { senderRole: true, isInternalNote: true, createdAt: true } as const;

export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export async function computeServiceHealth(prisma: PrismaClient, now: Date = new Date()): Promise<ServiceHealth> {
  const monthAgo = new Date(now.getTime() - 30 * 86_400_000);
  const inAnHour = new Date(now.getTime() + 3_600_000);

  const [open, recent, pending, holdsExpiring] = await Promise.all([
    prisma.ticket.findMany({
      where: { status: { in: [...OPEN] } },
      select: {
        status: true,
        priority: true,
        createdAt: true,
        messages: { select: MESSAGE_SELECT, orderBy: { createdAt: "asc" } },
      },
    }),
    prisma.ticket.findMany({
      where: { createdAt: { gte: monthAgo } },
      select: {
        createdAt: true,
        messages: {
          where: { senderRole: "CONCIERGE", isInternalNote: false },
          select: { createdAt: true },
          orderBy: { createdAt: "asc" },
          take: 1,
        },
      },
    }),
    prisma.refund.aggregate({ where: { status: "PENDING" }, _count: { id: true }, _sum: { amount: true } }),
    prisma.booking.count({
      where: { status: { in: ["PENDING", "PAYMENT_INITIATED"] }, expiresAt: { not: null, lt: inAnHour } },
    }),
  ]);

  let ticketsAwaitingReply = 0;
  let slaBreached = 0;
  let slaAtRisk = 0;
  let urgentOpen = 0;
  for (const t of open) {
    const sla = computeTicketSla(t, t.messages, now);
    if (sla.waitingOnTeamSince) ticketsAwaitingReply += 1;
    if (sla.state === "breached") slaBreached += 1;
    if (sla.state === "at_risk") slaAtRisk += 1;
    if (t.priority === "URGENT") urgentOpen += 1;
  }

  const responseHours = recent
    .filter((t) => t.messages.length > 0)
    .map((t) => (t.messages[0].createdAt.getTime() - t.createdAt.getTime()) / 3_600_000);
  const med = median(responseHours);

  return {
    ticketsAwaitingReply,
    slaBreached,
    slaAtRisk,
    urgentOpen,
    pendingRefunds: pending._count.id,
    pendingRefundAmount: Number(pending._sum.amount ?? 0),
    holdsExpiring,
    medianFirstResponseHours: med === null ? null : Math.round(med * 10) / 10,
  };
}
