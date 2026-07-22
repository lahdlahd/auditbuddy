import { prisma } from "./prisma";

// The reduced Pricing Engine for this slice: one config value, not the
// full versioned Rules Engine from Module 10 §3 (dynamic/promotional/
// bulk/enterprise pricing tiers don't exist yet since there's no paid
// tier at all yet — see the payment-gateway gap noted at the call site).
// Still config-driven, never hardcoded, per that section's own principle.
const FREE_TRIAL_CREDITS = Number(process.env.FREE_TRIAL_CREDITS ?? 3);

/**
 * Grants the free-trial credit balance to a user, exactly once. Idempotent
 * by construction (upsert with a no-op update) — safe to call both at
 * signup (Auth.js's createUser event) and defensively before every scan
 * for users who existed before this feature shipped.
 */
export async function grantFreeTrialCreditsIfNeeded(userId: string): Promise<void> {
  await prisma.creditAccount.upsert({
    where: { userId },
    update: {},
    create: { userId, balance: FREE_TRIAL_CREDITS },
  });
}

export async function getCreditBalance(userId: string): Promise<number> {
  const account = await prisma.creditAccount.findUnique({ where: { userId } });
  return account?.balance ?? 0;
}

/**
 * Atomically consumes one credit if the balance is positive. This is a
 * single conditional UPDATE — Postgres guarantees per-row atomicity for
 * this without needing an explicit transaction/lock (unlike the nonce
 * counter, which needed FOR UPDATE because it reads-then-writes a value
 * used elsewhere; here the WHERE clause itself is the concurrency guard).
 * Returns false if there was nothing to consume — this is the caller's
 * signal that payment (not yet built) would be required next.
 */
export async function tryConsumeCredit(userId: string): Promise<boolean> {
  const affectedRows = await prisma.$executeRaw`
    UPDATE credit_accounts
    SET balance = balance - 1, updated_at = now()
    WHERE user_id = ${userId} AND balance > 0
  `;
  return affectedRows > 0;
}

/**
 * Refunds one credit — used when a scan was charged but then failed for a
 * reason that wasn't the user's fault (a genuine RPC/network failure, not
 * an invalid address). Matches Module 10 §19's "audit failure" auto-refund
 * principle, reduced to a direct balance increment rather than the full
 * PaymentDisputes ledger, since there's no payment to dispute yet — only
 * credits.
 */
export async function refundCredit(userId: string): Promise<void> {
  await prisma.$executeRaw`
    UPDATE credit_accounts
    SET balance = balance + 1, updated_at = now()
    WHERE user_id = ${userId}
  `;
}
