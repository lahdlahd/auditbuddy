import { xLayerClient } from "./chain";
import type { Address } from "viem";

const SELFDESTRUCT_OPCODE = 0xff;
const DELEGATECALL_OPCODE = 0xf4;
const OWNER_SELECTOR = "0x8da5cb5b"; // owner() — standard Ownable selector

/**
 * Scans raw deployed bytecode for a target opcode, correctly skipping PUSH1..
 * PUSH32 (0x60-0x7f) data bytes so a byte that's merely *pushed data* is
 * never mistaken for a real opcode. A naive substring search over the hex
 * string would false-positive on this constantly (PUSH data is arbitrary
 * bytes) — this is a minimal but correct EVM bytecode walker, not a
 * heuristic string match. Still simpler than Module 4 §5.5's full Bytecode
 * Intelligence Engine (no library/proxy fingerprinting yet), but this one
 * check is genuinely accurate, not approximate.
 */
function scanForOpcode(bytecodeHex: string, targetOpcode: number): boolean {
  const hex = bytecodeHex.startsWith("0x") ? bytecodeHex.slice(2) : bytecodeHex;
  const bytes = Buffer.from(hex, "hex");

  let i = 0;
  while (i < bytes.length) {
    const op = bytes[i];
    if (op === targetOpcode) return true;

    if (op >= 0x60 && op <= 0x7f) {
      // PUSH1 (0x60) through PUSH32 (0x7f) — the following (op - 0x5f) bytes
      // are pushed data, not opcodes. Skip them.
      i += 1 + (op - 0x5f);
    } else {
      i += 1;
    }
  }
  return false;
}

/** Attempts an owner() eth_call. Returns null if the contract doesn't
 * implement it (reverts) rather than fabricating an address. */
async function probeOwner(address: Address): Promise<Address | null> {
  try {
    const result = await xLayerClient.call({
      to: address,
      data: OWNER_SELECTOR,
    });
    if (!result.data || result.data === "0x") return null;
    // owner() returns a single address, right-padded in a 32-byte word —
    // the address is the last 20 bytes (40 hex chars).
    const hex = result.data.slice(-40);
    const owner = `0x${hex}` as Address;
    if (owner === "0x0000000000000000000000000000000000000000") return null;
    return owner;
  } catch {
    // Reverted or unsupported — genuinely means "not detected", not "safe".
    return null;
  }
}

export interface StructuralFindings {
  hasBytecode: boolean;
  hasSelfdestruct: boolean;
  hasDelegatecall: boolean;
  ownerAddress: Address | null;
}

/**
 * Reduced, real (RPC-backed) structural analysis. Every field here is
 * genuinely computed from on-chain data — nothing is a placeholder or
 * fabricated default. This is a small slice of Module 4's full Bytecode
 * Intelligence Engine + Static Analysis Engine + Ownership Intelligence
 * Service (no Slither, no proxy/library fingerprinting, no multisig/timelock
 * classification yet) — three real checks, not sixteen.
 */
export async function runStructuralAnalysis(
  address: Address
): Promise<StructuralFindings> {
  const bytecode = await xLayerClient.getCode({ address });

  if (!bytecode || bytecode === "0x") {
    return {
      hasBytecode: false,
      hasSelfdestruct: false,
      hasDelegatecall: false,
      ownerAddress: null,
    };
  }

  const [hasSelfdestruct, hasDelegatecall, ownerAddress] = await Promise.all([
    Promise.resolve(scanForOpcode(bytecode, SELFDESTRUCT_OPCODE)),
    Promise.resolve(scanForOpcode(bytecode, DELEGATECALL_OPCODE)),
    probeOwner(address),
  ]);

  return { hasBytecode: true, hasSelfdestruct, hasDelegatecall, ownerAddress };
}
