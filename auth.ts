import NextAuth from "next-auth";
import GitHub from "next-auth/providers/github";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma } from "@/lib/prisma";
import { grantFreeTrialCreditsIfNeeded } from "@/lib/credits";

// Auth.js doesn't expose the database user id on `session.user` by
// default — only name/email/image. Everything in this app (scan
// ownership, API key ownership, the account page) depends on
// session.user.id, so it's added explicitly here.
declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      name?: string | null;
      email?: string | null;
      image?: string | null;
    };
  }
}

// Database sessions (not JWT) — since we already have Postgres via the
// Prisma adapter, database sessions are the more secure choice here: a
// session can be immediately revoked by deleting its row, unlike a JWT
// which remains valid until it expires regardless of server-side state.
export const { handlers, signIn, signOut, auth } = NextAuth({
  adapter: PrismaAdapter(prisma),
  providers: [GitHub],
  session: { strategy: "database" },
  callbacks: {
    session({ session, user }) {
      session.user.id = user.id;
      return session;
    },
  },
  events: {
    async createUser({ user }) {
      if (user.id) {
        await grantFreeTrialCreditsIfNeeded(user.id);
      }
    },
  },
});
