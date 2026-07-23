import { prisma } from "./prisma";

export interface PlatformMetrics {
  contractsAnalyzed: number;
  auditReceiptsGenerated: number;
  scansProcessed: number;
  averageAnalysisSeconds: number | null;
  registryAnchorsCreated: number;
  aiDecisionsGenerated: number;
}

/**
 * Every number here is a real, live query against Postgres — no demo/
 * placeholder data. On a fresh deployment with no scans yet, these are
 * genuinely zero (or null for the average), and the landing page displays
 * that honestly rather than padding it with fabricated activity.
 */
export async function getPlatformMetrics(): Promise<PlatformMetrics> {
  const [
    contractsAnalyzed,
    auditReceiptsGenerated,
    scansProcessed,
    registryAnchorsCreated,
    aiDecisionsGenerated,
    completedScans,
  ] = await Promise.all([
    prisma.contract.count(),
    prisma.auditReceipt.count(),
    prisma.smartContractScan.count(),
    prisma.auditReceipt.count({ where: { status: "anchored" } }),
    prisma.decisionResult.count({ where: { aiNarrative: { not: null } } }),
    prisma.smartContractScan.findMany({
      where: { completedAt: { not: null } },
      select: { startedAt: true, completedAt: true },
    }),
  ]);

  let averageAnalysisSeconds: number | null = null;
  if (completedScans.length > 0) {
    const totalMs = completedScans.reduce((sum: number, s: { startedAt: Date; completedAt: Date | null }) => {
      if (!s.completedAt) return sum;
      return sum + (s.completedAt.getTime() - s.startedAt.getTime());
    }, 0);
    averageAnalysisSeconds = Math.round(totalMs / completedScans.length / 1000);
  }

  return {
    contractsAnalyzed,
    auditReceiptsGenerated,
    scansProcessed,
    averageAnalysisSeconds,
    registryAnchorsCreated,
    aiDecisionsGenerated,
  };
}
