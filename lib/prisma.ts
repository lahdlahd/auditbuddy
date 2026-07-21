import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

// Prisma 7 requires an explicit driver adapter for every database — plain
// `new PrismaClient()` reading a schema-level `url` no longer works. The
// pooled (pgbouncer) connection string is used here for the app's runtime
// queries; migrations use the direct connection instead (prisma.config.ts).
const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });

// Singleton pattern to avoid exhausting the connection pool across hot
// reloads in dev and across serverless function invocations in prod —
// matches Module 2 §6's packages/database/src/client.ts intent.
const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    adapter,
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
