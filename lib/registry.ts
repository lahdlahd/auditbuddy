import { createWalletClient, createPublicClient, http, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { xLayerTestnet } from "./chain";

// Minimal ABI — only what this app actually calls. Kept in sync by hand
// with contracts/AuditBuddyRegistry.sol; if the contract's registerAudit
// signature changes, this must change with it.
const REGISTRY_ABI = [
  {
    type: "function",
    name: "registerAudit",
    stateMutability: "nonpayable",
    inputs: [
      { name: "receiptHash", type: "bytes32" },
      { name: "decisionHash", type: "bytes32" },
      { name: "evidenceHash", type: "bytes32" },
      { name: "scanTimestamp", type: "uint256" },
    ],
    outputs: [],
  },
  {
    type: "function",
    name: "isRegistered",
    stateMutability: "view",
    inputs: [{ name: "receiptHash", type: "bytes32" }],
    outputs: [{ type: "bool" }],
  },
] as const;

function getPublisherAccount() {
  const key = process.env.REGISTRY_PUBLISHER_PRIVATE_KEY;
  if (!key) {
    throw new Error(
      "REGISTRY_PUBLISHER_PRIVATE_KEY is not configured — contract not deployed yet or env var missing."
    );
  }
  // viem requires a 0x-prefixed hex string. Trim first — pasting into a
  // web-based env var UI (Vercel's dashboard, etc.) commonly carries an
  // invisible trailing newline or space that isn't visible when reviewing
  // the value, and would otherwise make an objectively correct key fail
  // hex validation for a completely non-obvious reason.
  const trimmed = key.trim();
  const normalized = trimmed.startsWith("0x") ? trimmed : `0x${trimmed}`;

  if (!/^0x[0-9a-fA-F]{64}$/.test(normalized)) {
    throw new Error(
      `REGISTRY_PUBLISHER_PRIVATE_KEY is not a valid 32-byte hex key after normalization (got length ${normalized.length}). Check for stray whitespace, truncation, or an extra character when it was set.`
    );
  }

  return privateKeyToAccount(normalized as Hex);
}

function getRegistryAddress() {
  const address = process.env.REGISTRY_CONTRACT_ADDRESS;
  if (!address) {
    throw new Error(
      "REGISTRY_CONTRACT_ADDRESS is not configured — deploy the contract first (see auditbuddy-contracts/)."
    );
  }
  return address as Hex;
}

/**
 * Publishes one receipt's hashes on-chain. Real transaction, real gas,
 * waits for confirmation before returning — matches Module 9 §5.1's
 * idempotency guarantee (a duplicate receiptHash reverts on-chain rather
 * than silently overwriting).
 */
export async function publishReceipt(params: {
  receiptHash: Hex;
  decisionHash: Hex;
  evidenceHash: Hex;
  scanTimestamp: number;
}): Promise<{ transactionHash: Hex }> {
  const account = getPublisherAccount();
  const address = getRegistryAddress();

  const walletClient = createWalletClient({
    account,
    chain: xLayerTestnet,
    transport: http(),
  });
  const publicClient = createPublicClient({
    chain: xLayerTestnet,
    transport: http(),
  });

  const hash = await walletClient.writeContract({
    address,
    abi: REGISTRY_ABI,
    functionName: "registerAudit",
    args: [
      params.receiptHash,
      params.decisionHash,
      params.evidenceHash,
      BigInt(params.scanTimestamp),
    ],
  });

  await publicClient.waitForTransactionReceipt({ hash });

  return { transactionHash: hash };
}
