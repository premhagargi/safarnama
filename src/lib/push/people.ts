import type { PrismaClient } from "@prisma/client";
import { bookingExtras } from "@/lib/documents/names";

/** "Vikram" for someone in a group, "you" when they travel alone. First names only: a lock screen is no place for more. */
export async function travellerFirstName(prisma: PrismaClient, b: { bookingNumber: string; leadName: string; travellers: number }, index: number): Promise<string> {
  if (b.travellers === 1) return "you";
  const name = (await bookingExtras(prisma, b)).names[index]?.split(/\s+/)[0];
  return name || `Traveller ${index + 1}`;
}
