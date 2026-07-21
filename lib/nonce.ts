import type { Address } from "viem";
import { createPublicClient, http } from "viem";
import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { xLayerTestnet } from "./chain";

/**
 * Atomically reserves the next transaction nonce for the publisher wallet,
 * via a short-lived Postgres row lock — this is what prevents two
 * concurrent scans from ever broadcasting transactions with the same
 * nonce (Module 2 §4's async-queue concern for registry-anchoring,
 * addressed here with a lightweight DB lock instead of a separate queue
 * service, per an explicit choice to avoid new infrastructure).
 *
 * The lock is held only for the increment itself (milliseconds) — never
 * across the slow on-chain confirmation wait, which happens entirely
 * outside any Postgres transaction. Holding a transaction open across
 * 10+ seconds of network I/O would risk exhausting Supabase's
 * transaction-pooling-mode connection pool under real concurrency,
 * defeating the point of this fix.
 *
 * Known accepted limitation: if a transaction broadcast fails outright
 * (a network error before the RPC node accepts it) after its nonce was
 * already reserved here, that nonce is permanently skipped, and every
 * later transaction from this wallet will queue behind the gap until it's
 * manually filled (e.g., by sending a no-op transaction at that nonce).
 * This is rare in practice — reservation happens immediately before a
 * well-formed, already-validated contract call — and is an explicit
 * tradeoff of this lightweight approach versus a full queue/retry system.
 */
export async function reserveNonce(publisherAddress: Address): Promise<number> {
  const chainId = xLayerTestnet.id;

  const bootstrapped = await prisma.publisherNonceCounter.findUnique({
    where: { chainId },
  });

  if (!bootstrapped) {
    // First time this chain has been used — seed the counter from the
    // real on-chain pending nonce. Outside any lock/transaction, since
    // this is a network call; safe to do more than once under a rare
    // concurrent-bootstrap race because the insert below is idempotent.
    const publicClient = createPublicClient({ chain: xLayerTestnet, transport: http() });
    const onChainNonce = await publicClient.getTransactionCount({
      address: publisherAddress,
      blockTag: "pending",
    });
    await prisma.$executeRaw`
      INSERT INTO publisher_nonce_counters (chain_id, next_nonce, updated_at)
      VALUES (${chainId}, ${onChainNonce}, now())
      ON CONFLICT (chain_id) DO NOTHING
    `;
  }

  // The actual serialization point — fast, no network I/O inside it.
  const rows = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    const locked = await tx.$queryRaw<{ next_nonce: number }[]>`
      SELECT next_nonce FROM publisher_nonce_counters
      WHERE chain_id = ${chainId}
      FOR UPDATE
    `;
    await tx.$executeRaw`
      UPDATE publisher_nonce_counters
      SET next_nonce = next_nonce + 1, updated_at = now()
      WHERE chain_id = ${chainId}
    `;
    return locked;
  });

  return rows[0].next_nonce;
}
