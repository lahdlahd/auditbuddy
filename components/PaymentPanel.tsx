"use client";

import { useState } from "react";
import { createWalletClient, custom, type Hex } from "viem";
import { xLayerTestnet } from "@/lib/chain";

// Minimal EIP-1193 provider shape — avoids pulling in a full wallet-connect
// library for this reduced slice. Every wallet (MetaMask, Rabby, etc.)
// injects window.ethereum matching this interface.
interface Eip1193Provider {
  request(args: { method: string; params?: unknown[] }): Promise<unknown>;
}

declare global {
  interface Window {
    ethereum?: Eip1193Provider;
  }
}

export type PaymentQuote = {
  receivingAddress: string;
  amountOkb: string;
  amountWei: string;
  chainId: number;
};

export function PaymentPanel({
  quote,
  onPaymentSubmitted,
}: {
  quote: PaymentQuote;
  onPaymentSubmitted: (txHash: string) => void;
}) {
  const [connectedAddress, setConnectedAddress] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "connecting" | "paying">("idle");
  const [error, setError] = useState<string | null>(null);

  async function connect() {
    if (!window.ethereum) {
      setError("No wallet found. Install MetaMask or a similar browser wallet.");
      return;
    }
    setStatus("connecting");
    setError(null);
    try {
      const accounts = (await window.ethereum.request({
        method: "eth_requestAccounts",
      })) as string[];
      setConnectedAddress(accounts[0] ?? null);
    } catch {
      setError("Wallet connection was rejected.");
    } finally {
      setStatus("idle");
    }
  }

  async function ensureCorrectChain() {
    if (!window.ethereum) return;
    const hexChainId = `0x${quote.chainId.toString(16)}`;
    try {
      await window.ethereum.request({
        method: "wallet_switchEthereumChain",
        params: [{ chainId: hexChainId }],
      });
    } catch {
      // Chain not added to the wallet yet — offer to add it.
      await window.ethereum.request({
        method: "wallet_addEthereumChain",
        params: [
          {
            chainId: hexChainId,
            chainName: xLayerTestnet.name,
            nativeCurrency: xLayerTestnet.nativeCurrency,
            rpcUrls: xLayerTestnet.rpcUrls.default.http,
            blockExplorerUrls: [xLayerTestnet.blockExplorers.default.url],
          },
        ],
      });
    }
  }

  async function pay() {
    if (!window.ethereum || !connectedAddress) return;
    setStatus("paying");
    setError(null);

    try {
      await ensureCorrectChain();

      const walletClient = createWalletClient({
        chain: xLayerTestnet,
        transport: custom(window.ethereum),
      });

      const hash = await walletClient.sendTransaction({
        account: connectedAddress as Hex,
        to: quote.receivingAddress as Hex,
        value: BigInt(quote.amountWei),
      });

      onPaymentSubmitted(hash);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Payment was rejected or failed to send."
      );
    } finally {
      setStatus("idle");
    }
  }

  return (
    <div className="max-w-2xl rounded-md border border-verdict-caution/40 bg-ink-raised px-5 py-4">
      <p className="text-sm text-foreground font-medium">
        Out of free credits — pay to continue
      </p>
      <p className="text-sm text-muted mt-1">
        Send{" "}
        <span className="font-mono text-foreground">{quote.amountOkb} OKB</span>{" "}
        on X Layer testnet to unlock this scan. This is a real on-chain
        payment, verified before the scan runs.
      </p>

      <div className="mt-4 flex items-center gap-3">
        {!connectedAddress ? (
          <button
            type="button"
            onClick={connect}
            disabled={status === "connecting"}
            className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-[#04222a] hover:brightness-110 transition-all disabled:opacity-60"
          >
            {status === "connecting" ? "Connecting…" : "Connect wallet"}
          </button>
        ) : (
          <>
            <span className="font-mono text-xs text-muted">
              {connectedAddress.slice(0, 6)}…{connectedAddress.slice(-4)}
            </span>
            <button
              type="button"
              onClick={pay}
              disabled={status === "paying"}
              className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-[#04222a] hover:brightness-110 transition-all disabled:opacity-60"
            >
              {status === "paying" ? "Sending…" : `Pay ${quote.amountOkb} OKB`}
            </button>
          </>
        )}
      </div>

      {error && <p className="mt-3 text-sm text-verdict-danger">{error}</p>}
    </div>
  );
}
