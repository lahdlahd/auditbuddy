import { NextResponse } from "next/server";
import { z } from "zod";
import { isAddress, getAddress, type Hex } from "viem";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { verifyApiKey } from "@/lib/apiKeys";
import { grantFreeTrialCreditsIfNeeded, tryConsumeCredit, refundCredit, getCreditBalance } from "@/lib/credits";
import { verifyPayment, getPaymentQuote } from "@/lib/payments";
import { runStructuralAnalysis } from "@/lib/analysis";
import { evaluate } from "@/lib/decision";
import { canonicalHash, computeReceiptHash } from "@/lib/hash";
import { publishReceipt } from "@/lib/registry";
import { generateNarrative, narrativeModelUsed } from "@/lib/ai";

// Vercel Hobby's default function timeout is well under what waiting for an
// on-chain transaction confirmation needs — 60s is Hobby's configurable max
// without Fluid Compute (Module 1's original deployment spec already
// anticipated this exact constraint).
export const maxDuration = 60;

/**
 * Resolves the calling user from either an API key (Authorization: Bearer,
 * for agent/programmatic use — Module 8's Agent API surface) or a session
 * cookie (dashboard use). Checked explicitly here, not just in middleware
 * — per CVE-2025-29927, middleware-only gating is not sufficient on its
 * own; every data-touching route verifies for itself.
 */
async function resolveUserId(req: Request): Promise<string | null> {
  const authHeader = req.headers.get("authorization");
  if (authHeader?.startsWith("Bearer ")) {
    const token = authHeader.slice("Bearer ".length).trim();
    return await verifyApiKey(token);
  }

  const session = await auth();
  return session?.user?.id ?? null;
}

// Input validated at the boundary (Module 1 §8) — malformed requests never
// reach the analysis or database layer.
const requestSchema = z.object({
  address: z.string().refine(isAddress, { message: "Not a valid EVM address" }),
  chainId: z.number().int().default(196), // X Layer mainnet default
  paymentTxHash: z
    .string()
    .regex(/^0x[0-9a-fA-F]{64}$/)
    .optional(),
});

export async function POST(req: Request) {
  const userId = await resolveUserId(req);
  if (!userId) {
    return NextResponse.json(
      {
        code: "UNAUTHORIZED",
        message: "Sign in or provide a valid API key (Authorization: Bearer <key>) to run a scan.",
      },
      { status: 401 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = requestSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { code: "INVALID_REQUEST", message: parsed.error.issues[0]?.message },
      { status: 400 }
    );
  }

  const address = getAddress(parsed.data.address); // checksummed
  const { chainId } = parsed.data;

  // Credit gating (Module 10 §5's ordering, reduced) — consumed before any
  // analysis work begins, exactly like a payment would be. Defensive grant
  // call first: covers users who signed in before this feature existed and
  // never got their free-trial balance from the createUser event.
  await grantFreeTrialCreditsIfNeeded(userId);
  const hadCredit = await tryConsumeCredit(userId);

  let paidVia: "credit" | "payment" = "credit";

  if (!hadCredit) {
    // Payment fallback (Module 10 §5) — only reached once credits are
    // exhausted, matching "credits consumed before requesting wallet
    // payment."
    const { paymentTxHash } = parsed.data;

    if (!paymentTxHash) {
      let quote;
      try {
        quote = getPaymentQuote();
      } catch {
        return NextResponse.json(
          {
            code: "OUT_OF_CREDITS",
            message:
              "You've used all your free scan credits, and the payment gateway isn't configured yet.",
          },
          { status: 402 }
        );
      }
      return NextResponse.json(
        {
          code: "PAYMENT_REQUIRED",
          message: "Out of free credits. Send the quoted amount and resubmit with the transaction hash.",
          payment: quote,
        },
        { status: 402 }
      );
    }

    const verification = await verifyPayment(paymentTxHash as Hex, userId);
    if (!verification.ok) {
      return NextResponse.json(
        { code: "PAYMENT_INVALID", message: verification.reason },
        { status: 402 }
      );
    }
    paidVia = "payment";
  }

  // Find-or-create the Contract row, deduplicated by (chainId, address) —
  // Module 2 §2.4.
  const contract = await prisma.contract.upsert({
    where: { chainId_address: { chainId, address } },
    update: {},
    create: { chainId, address },
  });

  const scan = await prisma.smartContractScan.create({
    data: { contractId: contract.id, userId, chainId, status: "analyzing" },
  });

  let findings;
  try {
    findings = await runStructuralAnalysis(address);
  } catch (err) {
    // Genuine RPC/network failure — never fabricate a result. Refund the
    // credit since the user didn't get a real scan out of it (Module 10
    // §19's audit-failure auto-refund principle, reduced). Payment-based
    // scans are NOT auto-refunded here — an on-chain refund is a real
    // outbound transaction, not a balance decrement, and that flow isn't
    // built yet (Module 10 §19's PaymentDisputes is the proper channel
    // for this once it exists).
    if (paidVia === "credit") {
      await refundCredit(userId);
    }
    await prisma.smartContractScan.update({
      where: { id: scan.id },
      data: {
        status: "failed",
        errorMessage: err instanceof Error ? err.message : "Unknown RPC error",
        completedAt: new Date(),
      },
    });
    return NextResponse.json(
      {
        code: "ANALYSIS_FAILED",
        message:
          "Could not reach X Layer to analyze this contract. Please try again.",
      },
      { status: 502 }
    );
  }

  if (!findings.hasBytecode) {
    // Not a contract at all — a distinct outcome from any verdict, never
    // forced into SAFE/CAUTION/DANGER.
    await prisma.smartContractScan.update({
      where: { id: scan.id },
      data: { status: "completed", completedAt: new Date() },
    });
    return NextResponse.json(
      {
        code: "NOT_A_CONTRACT",
        message: "No contract bytecode found at this address on X Layer.",
        scanId: scan.id,
      },
      { status: 200 }
    );
  }

  await prisma.staticAnalysisResult.create({
    data: {
      scanId: scan.id,
      hasBytecode: findings.hasBytecode,
      hasSelfdestruct: findings.hasSelfdestruct,
      hasDelegatecall: findings.hasDelegatecall,
      ownerAddress: findings.ownerAddress,
    },
  });

  const decision = evaluate(findings);

  // AI narrative (Module 3, reduced) — generated strictly AFTER the
  // verdict is final and passed the already-computed evidence/verdict as
  // fixed input. The model explains; it cannot see this as a question to
  // answer differently. Failure here never blocks the scan — falls back to
  // the deterministic reasoningSummary, which is always present regardless.
  let aiNarrative: string | null = null;
  let narrativeModel: string | null = null;
  try {
    aiNarrative = await generateNarrative({
      verdict: decision.verdict,
      hasSelfdestruct: findings.hasSelfdestruct,
      hasDelegatecall: findings.hasDelegatecall,
      ownerAddress: findings.ownerAddress,
      deterministicSummary: decision.reasoningSummary,
    });
    narrativeModel = narrativeModelUsed;
  } catch (err) {
    console.error("[ai] generateNarrative failed, falling back to deterministic summary:", err);
  }

  await prisma.decisionResult.create({
    data: {
      scanId: scan.id,
      verdict: decision.verdict,
      reasoningSummary: decision.reasoningSummary,
      aiNarrative,
      narrativeModel,
    },
  });

  await prisma.smartContractScan.update({
    where: { id: scan.id },
    data: { status: "completed", completedAt: new Date() },
  });

  // --- Receipt hashing + on-chain anchoring (Module 9, reduced) ---
  // Two committed hashes, not three — no separate Human Report artifact
  // exists yet in this slice (see AuditReceipt's schema comment).
  const evidenceHash = canonicalHash({
    hasSelfdestruct: findings.hasSelfdestruct,
    hasDelegatecall: findings.hasDelegatecall,
    ownerAddress: findings.ownerAddress,
  });
  const decisionHash = canonicalHash({
    verdict: decision.verdict,
    reasoningSummary: decision.reasoningSummary,
  });
  const scanTimestamp = new Date();
  const receiptHash = computeReceiptHash({
    scanId: scan.id,
    decisionHash,
    evidenceHash,
    timestamp: scanTimestamp.toISOString(),
    chainId,
  });

  const receipt = await prisma.auditReceipt.create({
    data: {
      scanId: scan.id,
      decisionHash,
      evidenceHash,
      receiptHash,
      status: "pending",
    },
  });

  let transactionHash: string | null = null;
  let registryStatus: "pending" | "anchored" | "failed" = "pending";

  try {
    const result = await publishReceipt({
      receiptHash: receiptHash as Hex,
      decisionHash: decisionHash as Hex,
      evidenceHash: evidenceHash as Hex,
      scanTimestamp: Math.floor(scanTimestamp.getTime() / 1000),
    });
    transactionHash = result.transactionHash;
    registryStatus = "anchored";
    await prisma.auditReceipt.update({
      where: { id: receipt.id },
      data: { status: "anchored", transactionHash },
    });
  } catch (err) {
    // Never fails the scan response over this — the verdict is already
    // valid and returned regardless of whether anchoring succeeded (Module
    // 2 §4's async/non-blocking philosophy, done synchronously-but-isolated
    // here since there's no queue yet in this reduced slice).
    console.error("[registry] publishReceipt failed:", err);
    registryStatus = "failed";
    await prisma.auditReceipt.update({
      where: { id: receipt.id },
      data: {
        status: "failed",
        errorMessage: err instanceof Error ? err.message : "Unknown registry error",
      },
    });
  }

  const remainingCredits = await getCreditBalance(userId);

  return NextResponse.json({
    scanId: scan.id,
    contractAddress: address,
    chainId,
    verdict: decision.verdict,
    remainingCredits,
    paidVia,
    // Prefer the AI narrative for display; the deterministic summary is
    // always included too, since it's the actual audit-trail text that
    // went into decisionHash — the two are allowed to read slightly
    // differently (one is a natural-language expansion of the other),
    // but the verdict itself can never disagree between them, since only
    // the deterministic side ever determines it.
    reasoningSummary: aiNarrative ?? decision.reasoningSummary,
    deterministicSummary: decision.reasoningSummary,
    narrativeModel,
    evidence: {
      hasSelfdestruct: findings.hasSelfdestruct,
      hasDelegatecall: findings.hasDelegatecall,
      ownerAddress: findings.ownerAddress,
    },
    receipt: {
      receiptHash,
      registryStatus,
      transactionHash,
    },
    // No confidence field — Module 6 §1.2(a): never exposed externally.
  });
}
