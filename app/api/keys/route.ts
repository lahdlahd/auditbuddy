import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { generateApiKey } from "@/lib/apiKeys";

// Deliberately session-only (never accepts an Authorization: Bearer key
// for this route) — an API key must never be usable to mint another API
// key. That would turn one leaked key into unlimited privilege escalation.
async function requireSession() {
  const session = await auth();
  if (!session?.user?.id) return null;
  return session.user.id;
}

const createKeySchema = z.object({
  name: z.string().min(1).max(100),
});

export async function POST(req: Request) {
  const userId = await requireSession();
  if (!userId) {
    return NextResponse.json(
      { code: "UNAUTHORIZED", message: "Sign in to create an API key." },
      { status: 401 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = createKeySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { code: "INVALID_REQUEST", message: parsed.error.issues[0]?.message },
      { status: 400 }
    );
  }

  const key = await generateApiKey(userId, parsed.data.name);

  // The ONLY response that ever contains the plaintext key. It is not
  // retrievable again after this point — the caller must save it now.
  return NextResponse.json({
    id: key.id,
    plaintext: key.plaintext,
    keyPrefix: key.keyPrefix,
    createdAt: key.createdAt,
  });
}

export async function GET() {
  const userId = await requireSession();
  if (!userId) {
    return NextResponse.json(
      { code: "UNAUTHORIZED", message: "Sign in to view API keys." },
      { status: 401 }
    );
  }

  const keys = await prisma.apiKey.findMany({
    where: { userId },
    select: {
      id: true,
      name: true,
      keyPrefix: true,
      lastUsedAt: true,
      revokedAt: true,
      createdAt: true,
    },
    orderBy: { createdAt: "desc" },
  });

  // Never returns keyHash — redacted by construction via `select` above,
  // not by remembering to omit it at the call site.
  return NextResponse.json({ keys });
}
