"use client";

import { useState, type FormEvent } from "react";
import { PaymentPanel, type PaymentQuote } from "./PaymentPanel";

type ScanResponse = {
  scanId: string;
  contractAddress: string;
  chainId: number;
  verdict: "SAFE_TO_PROCEED" | "PROCEED_WITH_CAUTION" | "DO_NOT_INTERACT";
  reasoningSummary: string;
  deterministicSummary: string;
  narrativeModel: string | null;
  remainingCredits: number;
  evidence: {
    hasSelfdestruct: boolean;
    hasDelegatecall: boolean;
    ownerAddress: string | null;
  };
  receipt: {
    receiptHash: string;
    registryStatus: "pending" | "anchored" | "failed";
    transactionHash: string | null;
  };
};

type ApiError = { code: string; message: string; payment?: PaymentQuote };

const verdictStyles: Record<
  ScanResponse["verdict"],
  { label: string; dot: string; text: string; border: string }
> = {
  SAFE_TO_PROCEED: {
    label: "SAFE TO PROCEED",
    dot: "bg-verdict-safe",
    text: "text-verdict-safe",
    border: "border-verdict-safe/40",
  },
  PROCEED_WITH_CAUTION: {
    label: "PROCEED WITH CAUTION",
    dot: "bg-verdict-caution",
    text: "text-verdict-caution",
    border: "border-verdict-caution/40",
  },
  DO_NOT_INTERACT: {
    label: "DO NOT INTERACT",
    dot: "bg-verdict-danger",
    text: "text-verdict-danger",
    border: "border-verdict-danger/40",
  },
};

export function ScanForm({ isSignedIn }: { isSignedIn: boolean }) {
  const [address, setAddress] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "done" | "error">(
    "idle"
  );
  const [result, setResult] = useState<ScanResponse | null>(null);
  const [notAContract, setNotAContract] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  async function submitScan(targetAddress: string, paymentTxHash?: string) {
    setStatus("loading");
    setResult(null);
    setError(null);
    setNotAContract(false);

    try {
      const res = await fetch("/api/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ address: targetAddress, paymentTxHash }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data as ApiError);
        setStatus("error");
        return;
      }

      if (data.code === "NOT_A_CONTRACT") {
        setNotAContract(true);
        setStatus("done");
        return;
      }

      setResult(data as ScanResponse);
      setStatus("done");
    } catch {
      setError({
        code: "NETWORK_ERROR",
        message: "Couldn't reach AuditBuddy. Check your connection and try again.",
      });
      setStatus("error");
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    await submitScan(address);
  }

  async function handlePaymentSubmitted(txHash: string) {
    // Same address that triggered PAYMENT_REQUIRED — resubmit automatically
    // once the wallet returns a transaction hash. Verification (confirmed,
    // correct recipient/amount, not reused) happens server-side.
    await submitScan(address, txHash);
  }

  return (
    <section id="analyze" className="mx-auto max-w-6xl px-6 py-16 border-t border-ink-line">
      <h2 className="font-mono text-2xl text-foreground mb-2">Analyze a contract</h2>
      <p className="text-sm text-muted mb-6 max-w-xl">
        Paste an X Layer contract address. This runs a reduced, real structural
        check (selfdestruct, delegatecall, and owner detection via live
        on-chain calls) — the full 16-check evidence engine lands in a later
        slice.
      </p>

      {!isSignedIn ? (
        <div className="max-w-2xl rounded-md border border-ink-line bg-ink-raised px-5 py-4">
          <p className="text-sm text-foreground">
            Sign in with GitHub (top right) to analyze a contract — scans are
            now tied to your account rather than fully anonymous.
          </p>
        </div>
      ) : (
        <>
      <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3 max-w-2xl">
        <input
          type="text"
          required
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          placeholder="0x..."
          className="flex-1 rounded-md border border-ink-line bg-ink-raised px-4 py-3 font-mono text-sm text-foreground placeholder:text-muted/60 focus:outline-none focus:border-accent-dim"
        />
        <button
          type="submit"
          disabled={status === "loading"}
          className="rounded-md bg-accent px-5 py-3 text-sm font-medium text-[#04222a] hover:brightness-110 transition-all disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {status === "loading" ? "Analyzing…" : "Analyze"}
        </button>
      </form>

      {status === "idle" && (
        <div className="mt-6 max-w-2xl">
          <p className="text-sm text-foreground/80">No analysis yet.</p>
          <p className="text-sm text-muted mt-1">
            Paste a verified smart contract address above to generate your
            first AI-powered security report.
          </p>
        </div>
      )}

      {status === "loading" && (
        <p className="mt-4 text-sm text-muted font-mono" role="status" aria-live="polite">
          Fetching bytecode from X Layer and running structural checks…
        </p>
      )}

      {status === "error" && error && error.code === "PAYMENT_REQUIRED" && error.payment && (
        <div className="mt-6">
          <PaymentPanel quote={error.payment} onPaymentSubmitted={handlePaymentSubmitted} />
        </div>
      )}

      {status === "error" && error && error.code !== "PAYMENT_REQUIRED" && (
        <div
          className={`mt-6 rounded-md border px-5 py-4 max-w-2xl ${
            error.code === "OUT_OF_CREDITS" || error.code === "PAYMENT_INVALID"
              ? "border-verdict-caution/40 bg-ink-raised"
              : "border-verdict-danger/40 bg-ink-raised"
          }`}
        >
          <p
            className={`text-sm font-medium ${
              error.code === "OUT_OF_CREDITS" || error.code === "PAYMENT_INVALID"
                ? "text-verdict-caution"
                : "text-verdict-danger"
            }`}
          >
            {error.code === "OUT_OF_CREDITS"
              ? "Out of free credits"
              : error.code === "PAYMENT_INVALID"
              ? "Payment could not be verified"
              : error.code}
          </p>
          <p className="text-sm text-muted mt-1">{error.message}</p>
        </div>
      )}

      {status === "done" && notAContract && (
        <div className="mt-6 rounded-md border border-ink-line bg-ink-raised px-5 py-4 max-w-2xl">
          <p className="text-sm text-foreground">
            No contract bytecode found at this address on X Layer.
          </p>
        </div>
      )}

      {status === "done" && result && (
        <div
          className={`mt-6 rounded-lg border ${verdictStyles[result.verdict].border} bg-ink-raised px-6 py-5 max-w-2xl`}
          aria-live="polite"
        >
          <div className="flex items-center gap-2">
            <span className={`h-2.5 w-2.5 rounded-full ${verdictStyles[result.verdict].dot}`} />
            <span className={`font-mono text-sm font-medium ${verdictStyles[result.verdict].text}`}>
              {verdictStyles[result.verdict].label}
            </span>
          </div>
          <div className="mt-3 flex items-center gap-2">
            <span
              className={`text-[10px] font-mono uppercase tracking-wide px-1.5 py-0.5 rounded border ${
                result.narrativeModel
                  ? "border-accent-dim text-accent"
                  : "border-ink-line text-muted"
              }`}
            >
              {result.narrativeModel ? `AI Explanation · ${result.narrativeModel}` : "Deterministic summary (AI unavailable)"}
            </span>
          </div>
          <p className="mt-2 text-sm text-foreground/90 leading-relaxed">
            {result.reasoningSummary}
          </p>
          <div className="mt-4 pt-4 border-t border-ink-line space-y-1.5 font-mono text-xs text-muted">
            <div className="flex justify-between">
              <span>Selfdestruct opcode present</span>
              <span>{result.evidence.hasSelfdestruct ? "yes" : "no"}</span>
            </div>
            <div className="flex justify-between">
              <span>Delegatecall opcode present</span>
              <span>{result.evidence.hasDelegatecall ? "yes" : "no"}</span>
            </div>
            <div className="flex justify-between">
              <span>Owner address</span>
              <span>{result.evidence.ownerAddress ?? "none detected"}</span>
            </div>
          </div>

          <div className="mt-4 pt-4 border-t border-ink-line space-y-1.5 font-mono text-xs">
            <div className="flex justify-between">
              <span className="text-muted">Receipt hash</span>
              <span className="text-foreground/80">
                {result.receipt.receiptHash.slice(0, 10)}…
                {result.receipt.receiptHash.slice(-6)}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-muted">Registry status</span>
              {result.receipt.registryStatus === "anchored" && result.receipt.transactionHash ? (
                <a
                  href={`https://www.oklink.com/xlayer-test/tx/${result.receipt.transactionHash}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-accent hover:underline"
                >
                  ✓ anchored — view on X Layer testnet ↗
                </a>
              ) : result.receipt.registryStatus === "failed" ? (
                <span className="text-verdict-caution">
                  not anchored (will retry on next request)
                </span>
              ) : (
                <span className="text-muted">pending</span>
              )}
            </div>
          </div>
          <p className="mt-3 text-xs text-muted/70">
            {result.remainingCredits} free scan{result.remainingCredits === 1 ? "" : "s"} remaining
          </p>
        </div>
      )}
        </>
      )}
    </section>
  );
}
