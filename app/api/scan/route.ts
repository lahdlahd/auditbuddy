import { NextResponse } from "next/server";
import { z } from "zod";
import { isAddress, getAddress, type Hex } from "viem";
import { prisma } from "@/lib/prisma";
import { runStructuralAnalysis } from "@/lib/analysis";
import { evaluate } from "@/lib/decision";
import { canonicalHash, computeReceiptHash } from "@/lib/hash";
import { publishReceipt } from "@/lib/registry";

// Vercel Hobby's default function timeout is well under what waiting for an
// on-chain transaction confirmation needs — 60s is Hobby's configurable max
// without Fluid Compute (Module 1's original deployment spec already
// anticipated this exact constraint).
export const maxDuration = 60;

// Input validated at the boundary (Module 1 §8) — malformed requests never
// reach the analysis or database layer.
const requestSchema = z.object({
  address: z.string().refine(isAddress, { message: "Not a valid EVM address" }),
  chainId: z.number().int().default(196), // X Layer mainnet default
});

export async function POST(req: Request) {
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

  // Find-or-create the Contract row, deduplicated by (chainId, address) —
  // Module 2 §2.4.
  const contract = await prisma.contract.upsert({
    where: { chainId_address: { chainId, address } },
    update: {},
    create: { chainId, address },
  });

  const scan = await prisma.smartContractScan.create({
    data: { contractId: contract.id, chainId, status: "analyzing" },
  });

  let findings;
  try {
    findings = await runStructuralAnalysis(address);
  } catch (err) {
    // Genuine RPC/network failure — never fabricate a result. Mark the scan
    // failed and say so, matching Module 4 §7's error-handling philosophy.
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

  await prisma.decisionResult.create({
    data: {
      scanId: scan.id,
      verdict: decision.verdict,
      reasoningSummary: decision.reasoningSummary,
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

  return NextResponse.json({
    scanId: scan.id,
    contractAddress: address,
    chainId,
    verdict: decision.verdict,
    reasoningSummary: decision.reasoningSummary,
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
