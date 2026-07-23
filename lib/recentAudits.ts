import { prisma } from "./prisma";

export interface RecentAudit {
  contractAddress: string;
  chainId: number;
  verdict: "SAFE_TO_PROCEED" | "PROCEED_WITH_CAUTION" | "DO_NOT_INTERACT" | null;
  createdAt: string;
  receiptStatus: "pending" | "anchored" | "failed" | null;
}

/**
 * Real recent scan activity — no demo data. Deliberately excludes which
 * user requested each scan: the contract address and verdict are public
 * blockchain-adjacent information (the address itself is public on-chain
 * data), but who asked AuditBuddy to check it is not shown here.
 */
export async function getRecentAudits(limit = 5): Promise<RecentAudit[]> {
  const scans = await prisma.smartContractScan.findMany({
    where: { status: "completed" },
    orderBy: { createdAt: "desc" },
    take: limit,
    select: {
      chainId: true,
      createdAt: true,
      contract: { select: { address: true } },
      decisionResult: { select: { verdict: true } },
      auditReceipt: { select: { status: true } },
    },
  });

  return scans.map(
    (s: {
      chainId: number;
      createdAt: Date;
      contract: { address: string };
      decisionResult: { verdict: "SAFE_TO_PROCEED" | "PROCEED_WITH_CAUTION" | "DO_NOT_INTERACT" } | null;
      auditReceipt: { status: "pending" | "anchored" | "failed" } | null;
    }) => ({
      contractAddress: s.contract.address,
      chainId: s.chainId,
      verdict: s.decisionResult?.verdict ?? null,
      createdAt: s.createdAt.toISOString(),
      receiptStatus: s.auditReceipt?.status ?? null,
    })
  );
}
