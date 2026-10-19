import { PrismaClient } from "@prisma/client";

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
        })))
    : null
) as unknown as PrismaClient;
