import type { StructuralFindings } from "./analysis";

export type Verdict =
  | "SAFE_TO_PROCEED"
  | "PROCEED_WITH_CAUTION"
  | "DO_NOT_INTERACT";

export interface DecisionResult {
  verdict: Verdict;
  reasoningSummary: string;
}

/**
 * Reduced Rules Engine — same deterministic, LLM-free design as Module 6
 * §6.4's seed rules, operating on 3 real signals instead of the full
 * 16-check table. No confidence score is computed or exposed, per Module 6
 * §1.2(a)'s amendment, honored from the very first version of this engine
 * rather than added later. Every branch below maps 1:1 to a specific,
 * named signal — never a fabricated or default verdict.
 */
export function evaluate(findings: StructuralFindings): DecisionResult {
  if (findings.hasSelfdestruct) {
    return {
      verdict: "DO_NOT_INTERACT",
      reasoningSummary:
        "This contract's bytecode contains a SELFDESTRUCT instruction, meaning it can be permanently destroyed, potentially taking any funds or state with it.",
    };
  }

  if (findings.hasDelegatecall && findings.ownerAddress) {
    return {
      verdict: "PROCEED_WITH_CAUTION",
      reasoningSummary:
        "This contract uses DELEGATECALL (a common upgradeable-proxy pattern) and still has an active owner address. Its logic could be changed by that owner after you've already interacted with it.",
    };
  }

  if (findings.ownerAddress) {
    return {
      verdict: "PROCEED_WITH_CAUTION",
      reasoningSummary: `This contract has an active owner (${findings.ownerAddress}) that has not been renounced. Ownership has not been given up, so privileged functions may still be exercised.`,
    };
  }

  return {
    verdict: "SAFE_TO_PROCEED",
    reasoningSummary:
      "No selfdestruct capability, no delegatecall-based upgrade pattern, and no active owner address were found in this reduced analysis.",
  };
}
