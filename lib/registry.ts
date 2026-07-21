import { createWalletClient, createPublicClient, http, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { xLayerTestnet } from "./chain";
import { reserveNonce } from "./nonce";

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
  // viem requires a 0x-prefixed, exactly-64-hex-digit string. Web-form paste
  // (Vercel's dashboard env var UI, etc.) can introduce invisible Unicode
  // whitespace that plain .trim() doesn't catch. Strip any leading garbage
  // plus an optional 0x/0X marker, then strip any remaining non-hex noise
  // (trailing newlines, stray characters) — order matters here, since
  // stripping non-hex characters first would incorrectly eat the "x" in a
  // legitimate "0x" prefix.
  const withoutPrefix = key.replace(/^[^0-9a-fA-F]*0x/i, "");
  const hexOnly = withoutPrefix.replace(/[^0-9a-fA-F]/g, "");
  const normalized = `0x${hexOnly}`;

  if (!/^0x[0-9a-fA-F]{64}$/.test(normalized)) {
    throw new Error(
      `REGISTRY_PUBLISHER_PRIVATE_KEY is not a valid 32-byte hex key after stripping non-hex characters (got ${hexOnly.length} hex digits, expected 64). The stored value itself is malformed — re-copy it directly from its source, not from another file.`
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
  // Same defensive stripping as getPublisherAccount() — strip any leading
  // garbage + 0x prefix, then any remaining non-hex noise, since env vars
  // entered through a web UI have repeatedly picked up stray characters
  // (invisible whitespace, or literal artifacts like a trailing `$` copied
  // from a `cat -A` line-ending marker).
  const withoutPrefix = address.replace(/^[^0-9a-fA-F]*0x/i, "");
  const hexOnly = withoutPrefix.replace(/[^0-9a-fA-F]/g, "");
  const normalized = `0x${hexOnly}`;

  if (!/^0x[0-9a-fA-F]{40}$/.test(normalized)) {
    throw new Error(
      `REGISTRY_CONTRACT_ADDRESS is not a valid 20-byte address after stripping non-hex characters (got ${hexOnly.length} hex digits, expected 40). The stored value itself is malformed — re-copy it directly from the deploy script's output, not from another command's output.`
    );
  }

  return normalized as Hex;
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

  // Reserved via a brief Postgres lock (lib/nonce.ts) — this is what
  // prevents two concurrent scans from ever broadcasting with the same
  // nonce, which would otherwise cause one transaction to fail or be
  // silently dropped under real concurrent load.
  const nonce = await reserveNonce(account.address);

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
    nonce,
  });

  await publicClient.waitForTransactionReceipt({ hash });

  return { transactionHash: hash };
}
