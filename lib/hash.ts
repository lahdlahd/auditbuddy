import { createHash } from "node:crypto";

/**
 * Deterministic sha256 over a canonical JSON serialization. Object keys are
 * sorted so two calls with the same logical content (regardless of key
 * insertion order) always produce the identical hash — this is what makes
 * hash comparison meaningful for verification later (Module 9 §4.2's
 * canonicalization rule), not an artifact of serialization noise.
 */
export function canonicalHash(content: Record<string, unknown>): string {
  const sorted = sortKeysDeep(content);
  const json = JSON.stringify(sorted);
  return "0x" + createHash("sha256").update(json).digest("hex");
}

function sortKeysDeep(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sortKeysDeep);
  }
  if (value !== null && typeof value === "object") {
    return Object.keys(value as Record<string, unknown>)
      .sort()
      .reduce<Record<string, unknown>>((acc, key) => {
        acc[key] = sortKeysDeep((value as Record<string, unknown>)[key]);
        return acc;
      }, {});
  }
  return value;
}

/**
 * The receipt hash is a hash-of-hashes over the two committed components
 * plus identifying metadata — this is what makes the receipt independently
 * reconstructable by anyone holding just its parts, without needing to trust
 * a database lookup (Module 9 §1.2's composition rule, reduced to two
 * components since there's no separate Human Report artifact yet — see the
 * schema comment on AuditReceipt).
 */
export function computeReceiptHash(params: {
  scanId: string;
  decisionHash: string;
  evidenceHash: string;
  timestamp: string;
  chainId: number;
}): string {
  return canonicalHash({
    scanId: params.scanId,
    decisionHash: params.decisionHash,
    evidenceHash: params.evidenceHash,
    timestamp: params.timestamp,
    chainId: params.chainId,
  });
}
