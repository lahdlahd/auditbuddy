import { config as loadEnv } from "dotenv";
import { defineConfig, env } from "prisma/config";

// Prisma 7 moved connection config out of schema.prisma entirely. The CLI
// (prisma generate / prisma migrate) reads this file directly — it does NOT
// go through Next.js's automatic .env.local loading, so we load it
// explicitly here.
loadEnv({ path: ".env.local" });

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    // Migrations need a direct (non-pgbouncer-pooled) connection — this is
    // intentionally DIRECT_URL, not DATABASE_URL. The pooled connection
    // string is used at runtime by the app (lib/prisma.ts) instead.
    url: env("DIRECT_URL"),
  },
});
