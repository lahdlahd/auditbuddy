import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return NextResponse.json(
      { code: "UNAUTHORIZED", message: "Sign in to revoke an API key." },
      { status: 401 }
    );
  }

  const { id } = await params;

  // Scoped to the caller's own userId — never lets one user revoke
  // another's key by guessing an id.
  const key = await prisma.apiKey.findUnique({ where: { id } });
  if (!key || key.userId !== userId) {
    return NextResponse.json(
      { code: "NOT_FOUND", message: "API key not found." },
      { status: 404 }
    );
  }

  await prisma.apiKey.update({
    where: { id },
    data: { revokedAt: new Date() },
  });

  return NextResponse.json({ revoked: true });
}
