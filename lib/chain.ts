import { createPublicClient, http, defineChain } from "viem";

// X Layer mainnet — chain ID 196, OKB as native gas token.
// Public RPC per X Layer's own docs (web3.okx.com/xlayer/docs): rpc.xlayer.tech
// Overridable via X_LAYER_RPC_URL so a dedicated provider (Alchemy/Chainstack/
// QuickNode) can be swapped in later via config only, per Module 1's
// "never hardcode, config-driven" principle — no code change needed then.
export const xLayer = defineChain({
  id: 196,
  name: "X Layer",
  nativeCurrency: { name: "OKB", symbol: "OKB", decimals: 18 },
  rpcUrls: {
    default: {
      http: [process.env.X_LAYER_RPC_URL ?? "https://rpc.xlayer.tech"],
    },
  },
  blockExplorers: {
    default: { name: "X Layer Explorer", url: "https://www.oklink.com/xlayer" },
  },
});

export const xLayerClient = createPublicClient({
  chain: xLayer,
  transport: http(),
});
