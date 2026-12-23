/**
 * Saved passports, server side. Every detail is sealed with PII_KEY and tied to
 * its owner and traveller, so a row copied elsewhere won't open. Only the last
 * four characters and the expiry date are stored readable, for lists and clean-up.
 */
import type { PrismaClient, SavedPassport } from "@prisma/client";
import { last4, openText, sealText } from "@/lib/pii";
import { KEEP_UNUSED_DAYS, passportStatus, type PassportDetails, type PassportView } from "./rules";

const context = (userId: string, travellerId: string) => `passport:${userId}:${travellerId}`;

export function readPassport(p: SavedPassport): PassportDetails {
  return JSON.parse(openText(p.secret, context(p.userId, p.travellerId))) as PassportDetails;
}

/** Everything but the number. */
export function viewPassport(p: SavedPassport, today: string): PassportView {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- left out on purpose
  const { number: _number, ...rest } = readPassport(p);
  return {
    ...rest,
    last4: p.last4,
    status: passportStatus(p.expiresOn, today),
    lastUsedAt: p.lastUsedAt?.toISOString() ?? null,
    updatedAt: p.updatedAt.toISOString(),
  };
}

/** Saves or replaces one traveller's passport. An empty number keeps the saved one. */
export async function savePassport(prisma: PrismaClient, userId: string, travellerId: string, d: PassportDetails): Promise<SavedPassport> {
  const ctx = context(userId, travellerId);
  const existing = await prisma.savedPassport.findUnique({ where: { travellerId } });
  const number = d.number || (existing ? readPassport(existing).number : "");
  if (!number) throw new Error("Passport number missing");
  const full: PassportDetails = { ...d, number };
  const data = { userId, secret: sealText(JSON.stringify(full), ctx), last4: last4(number), expiresOn: d.expiresOn, consentAt: new Date() };
  return prisma.savedPassport.upsert({ where: { travellerId }, create: { travellerId, ...data }, update: data });
}

export const markPassportUsed = (prisma: PrismaClient, id: string) =>
  prisma.savedPassport.update({ where: { id }, data: { lastUsedAt: new Date() } });

/** Deletes saved passports that have expired or haven't been used for a year. */
export async function purgeSavedPassports(prisma: PrismaClient, today: string, now = new Date()): Promise<number> {
  const unusedSince = new Date(now.getTime() - KEEP_UNUSED_DAYS * 86_400_000);
  const result = await prisma.savedPassport.deleteMany({
    where: {
      OR: [
        { expiresOn: { lt: today } },
        { lastUsedAt: null, updatedAt: { lt: unusedSince } },
        { lastUsedAt: { lt: unusedSince }, updatedAt: { lt: unusedSince } },
      ],
    },
  }).catch((e: unknown) => {
    // Until the table is added to this database there is nothing to clear.
    if (tableMissing(e)) return { count: 0 };
    throw e;
  });
  return result.count;
}

/** True when the error means the SavedPassport table hasn't been added to this database yet. */
export const tableMissing = (e: unknown) =>
  typeof e === "object" && e !== null && "code" in e && (e as { code?: string }).code === "P2021";
