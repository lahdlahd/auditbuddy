import { createPublicClient, http, parseEther, type Hex, type Address } from "viem";
import { xLayerTestnet } from "./chain";
import { prisma } from "./prisma";

// Reduced Pricing Engine (Module 10 §3) — one config value, native testnet
// OKB rather than USDC/USDG. Config-driven, never hardcoded, even though
// there's only one price tier right now.
const SCAN_PRICE_OKB = process.env.SCAN_PRICE_OKB ?? "0.001";

function getReceivingAddress(): Address {
  const address = process.env.PAYMENT_RECEIVING_ADDRESS;
  if (!address) {
    throw new Error("PAYMENT_RECEIVING_ADDRESS is not configured.");
  }
  return address as Address;
}

export function getPaymentQuote() {
  return {
    receivingAddress: getReceivingAddress(),
    amountOkb: SCAN_PRICE_OKB,
    amountWei: parseEther(SCAN_PRICE_OKB).toString(),
    chainId: xLayerTestnet.id,
  };
}

export type PaymentVerificationResult =
  | { ok: true }
  | { ok: false; reason: string };

/**
 * Verifies a claimed payment before letting a scan proceed — the on-chain
 * equivalent of Module 8 §10.2's "no payment, no audit" gate. Every check
 * here is real: confirms the transaction actually exists and is
 * confirmed, went to the correct address, carries at least the required
 * amount, and hasn't already been used for a prior scan.
 */
export async function verifyPayment(
  txHash: Hex,
  userId: string
): Promise<PaymentVerificationResult> {
  const existing = await prisma.paymentTransaction.findUnique({
    where: { transactionHash: txHash },
  });
  if (existing) {
    return { ok: false, reason: "This payment has already been used for a scan." };
  }

  const publicClient = createPublicClient({ chain: xLayerTestnet, transport: http() });

  let receipt;
  try {
    // Waits for confirmation rather than requiring it already be mined —
    // a freshly-submitted payment often isn't confirmed yet by the time
    // the frontend resubmits the scan request.
    receipt = await publicClient.waitForTransactionReceipt({ hash: txHash, timeout: 30_000 });
  } catch {
    return { ok: false, reason: "Payment transaction not found or not yet confirmed." };
  }

  if (receipt.status !== "success") {
    return { ok: false, reason: "Payment transaction failed on-chain." };
  }

  const tx = await publicClient.getTransaction({ hash: txHash });
  const { receivingAddress, amountWei } = getPaymentQuote();

  if (tx.to?.toLowerCase() !== receivingAddress.toLowerCase()) {
    return { ok: false, reason: "Payment was not sent to the correct address." };
  }

  if (tx.value < BigInt(amountWei)) {
    return { ok: false, reason: "Payment amount is insufficient." };
  }

  try {
    await prisma.paymentTransaction.create({
      data: {
        userId,
        transactionHash: txHash,
        amountWei: tx.value.toString(),
        chainId: xLayerTestnet.id,
      },
    });
  } catch {
    // Unique constraint race — two concurrent requests verifying the same
    // tx hash. Whichever loses this race treats it as already-used rather
    // than crashing.
    return { ok: false, reason: "This payment has already been used for a scan." };
  }

  return { ok: true };
}
