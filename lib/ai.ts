import OpenAI from "openai";

// Configurable via env so a different tier (Sol for higher quality, Luna
// for lower cost) can be swapped in without a code change — matches the
// "never hardcode, config-driven" principle already used for RPC URLs.
// Terra is the default: a templated explanation task like this doesn't
// need flagship-tier reasoning, but the output is user-facing security
// guidance, so it's worth more than the cheapest tier.
const DEFAULT_MODEL = process.env.OPENAI_MODEL ?? "gpt-5.6-terra";

let client: OpenAI | null = null;

function getClient(): OpenAI {
  if (!client) {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      throw new Error("OPENAI_API_KEY is not configured.");
    }
    client = new OpenAI({ apiKey });
  }
  return client;
}

export interface NarrativeInput {
  verdict: "SAFE_TO_PROCEED" | "PROCEED_WITH_CAUTION" | "DO_NOT_INTERACT";
  hasSelfdestruct: boolean;
  hasDelegatecall: boolean;
  ownerAddress: string | null;
  deterministicSummary: string;
}

// The core boundary this entire feature exists to enforce: the model
// explains a verdict it is GIVEN, it never re-derives or hedges on it.
// Every field passed in `input` below comes from already-computed,
// already-validated data (lib/decision.ts's deterministic evaluate()) —
// none of it is free-form user text, so this has a much smaller prompt-
// injection surface than a typical user-facing LLM feature (booleans, an
// enum, and a hex address read from chain state, not arbitrary strings).
const SYSTEM_INSTRUCTIONS = `
You are AuditBuddy's explanation layer for smart contract security analysis.

You are given a FINAL, ALREADY-DECIDED verdict and the exact evidence that
produced it. Your only job is to explain this evidence in clear, plain
language for someone with no smart contract background.

Strict rules, never break these:
- Never change, question, or hedge on the verdict you are given — state it as settled fact.
- Never invent findings, risks, or evidence beyond what is listed below. If something isn't mentioned, it was not checked — say so plainly rather than guessing or implying more was verified.
- Never claim more analysis was performed than what is listed. This is a reduced, 3-signal check (selfdestruct capability, delegatecall-based upgrade pattern, active owner presence) — not a full audit — and the explanation should be honest about that scope.
- 2-4 sentences. Plain English. Briefly define any technical term you use.
`.trim();

/**
 * Generates a plain-language explanation of an already-final verdict.
 * Never called before the deterministic decision exists, and its output is
 * never hashed into the on-chain receipt — the AI narrative is purely
 * presentational (Module 6 §10's Explainability Layer, reduced), while
 * decisionHash stays computed only from the deterministic verdict +
 * reasoningSummary, so the receipt remains exactly reproducible regardless
 * of any variation in the model's phrasing between calls.
 */
export async function generateNarrative(input: NarrativeInput): Promise<string> {
  const openai = getClient();

  const response = await openai.responses.create({
    model: DEFAULT_MODEL,
    instructions: SYSTEM_INSTRUCTIONS,
    input: JSON.stringify({
      verdict: input.verdict,
      evidence: {
        hasSelfdestruct: input.hasSelfdestruct,
        hasDelegatecall: input.hasDelegatecall,
        ownerAddress: input.ownerAddress,
      },
      deterministicReasoningAlreadyComputed: input.deterministicSummary,
    }),
  });

  const text = response.output_text?.trim();
  if (!text) {
    throw new Error("OpenAI returned an empty narrative.");
  }
  return text;
}

export const narrativeModelUsed = DEFAULT_MODEL;
