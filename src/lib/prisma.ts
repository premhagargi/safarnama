import { PrismaClient } from "@prisma/client";

/**
 * Interactive transactions get room to finish. Prisma's default is 5 seconds,
 * which a refund or booking (a dozen round trips under a row lock) can pass on
 * a slow link to the database. A transaction cut off halfway leaves work
 * half-done, so wait longer rather than fail.
 */
const TRANSACTION_OPTIONS = { maxWait: 10_000, timeout: 30_000 } as const;

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

/**
 * Returns the PrismaClient instance if DATABASE_URL is configured, or null otherwise.
 * Prevents build-time crashes when credentials are not yet supplied.
 */
export function getPrisma(): PrismaClient | null {
  if (!process.env.DATABASE_URL) {
    return null;
  }

  if (!globalForPrisma.prisma) {
    globalForPrisma.prisma = new PrismaClient({
      log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
      transactionOptions: TRANSACTION_OPTIONS,
    });
  }

  return globalForPrisma.prisma;
}

/**
 * Singleton Prisma Client instance for server actions and route handlers.
 * Instantiated safely only when DATABASE_URL is present.
 */
export const prisma = (
  typeof process !== "undefined" && process.env.DATABASE_URL
    ? (globalForPrisma.prisma ??
        (globalForPrisma.prisma = new PrismaClient({
          log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
          transactionOptions: TRANSACTION_OPTIONS,
        })))
    : null
) as unknown as PrismaClient;
