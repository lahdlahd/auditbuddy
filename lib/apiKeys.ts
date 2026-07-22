import { randomBytes, createHash } from "node:crypto";
import { prisma } from "./prisma";

const KEY_PREFIX = "abk_"; // AuditBuddy Key — recognizable in logs/UIs

function hashKey(plaintext: string): string {
  return createHash("sha256").update(plaintext).digest("hex");
}

/**
 * Generates a new API key for a user. The plaintext value is returned here
 * and ONLY here — it is never stored, never logged, and cannot be
 * retrieved again after this call returns (Module 2 §2.1's "shown exactly
 * once" security principle). Only its hash and an 8-character prefix (for
 * identifying the key in a UI list) are persisted.
 */
export async function generateApiKey(userId: string, name: string) {
  const secret = randomBytes(32).toString("hex");
  const plaintext = `${KEY_PREFIX}${secret}`;
  const keyHash = hashKey(plaintext);
  const keyPrefix = plaintext.slice(0, 12);

  const record = await prisma.apiKey.create({
    data: { userId, name, keyHash, keyPrefix },
  });

  return { id: record.id, plaintext, keyPrefix, createdAt: record.createdAt };
}

/**
 * Verifies a presented API key and returns the associated userId, or null
 * if it's missing, malformed, revoked, or unrecognized. Never throws for
 * an invalid key — an invalid key is an expected, ordinary outcome for
 * this function, not an error condition.
 */
export async function verifyApiKey(plaintext: string): Promise<string | null> {
  if (!plaintext.startsWith(KEY_PREFIX)) return null;

  const keyHash = hashKey(plaintext);
  const record = await prisma.apiKey.findUnique({ where: { keyHash } });

  if (!record || record.revokedAt) return null;

  // Best-effort — never blocks the caller if this write is slow/fails.
  prisma.apiKey
    .update({ where: { id: record.id }, data: { lastUsedAt: new Date() } })
    .catch(() => {});

  return record.userId;
}
