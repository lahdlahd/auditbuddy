import { redirect } from "next/navigation";
import Link from "next/link";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { grantFreeTrialCreditsIfNeeded, getCreditBalance } from "@/lib/credits";
import { ApiKeyManager } from "@/components/ApiKeyManager";

export default async function AccountPage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/");
  }

  // Defensive — covers accounts created before the credits feature existed.
  await grantFreeTrialCreditsIfNeeded(session.user.id);
  const creditBalance = await getCreditBalance(session.user.id);

  const keys = await prisma.apiKey.findMany({
    where: { userId: session.user.id },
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

  // Dates aren't serializable across the server/client boundary as Date
  // objects — convert explicitly rather than relying on implicit coercion.
  const serializedKeys = keys.map(
    (k: {
      id: string;
      name: string;
      keyPrefix: string;
      lastUsedAt: Date | null;
      revokedAt: Date | null;
      createdAt: Date;
    }) => ({
      ...k,
      lastUsedAt: k.lastUsedAt?.toISOString() ?? null,
      revokedAt: k.revokedAt?.toISOString() ?? null,
      createdAt: k.createdAt.toISOString(),
    })
  );

  return (
    <div className="min-h-full flex flex-col">
      <header className="border-b border-ink-line">
        <div className="mx-auto max-w-4xl px-6 h-16 flex items-center justify-between">
          <Link href="/" className="font-mono text-sm tracking-tight text-foreground">
            AuditBuddy
          </Link>
          <span className="text-sm text-muted">
            {session.user.name ?? session.user.email}
          </span>
        </div>
      </header>

      <main className="flex-1 mx-auto max-w-4xl px-6 py-12 w-full">
        <div className="mb-10 rounded-md border border-ink-line bg-ink-raised px-5 py-4 flex items-center justify-between">
          <div>
            <p className="text-sm text-foreground font-medium">Scan credits</p>
            <p className="text-xs text-muted mt-0.5">
              Free-trial balance — payment for additional scans isn&apos;t wired
              up yet.
            </p>
          </div>
          <span className="font-mono text-2xl text-accent">{creditBalance}</span>
        </div>

        <h1 className="font-mono text-2xl text-foreground mb-2">API Keys</h1>
        <p className="text-sm text-muted mb-8 max-w-xl">
          Use an API key to call the scan endpoint programmatically —{" "}
          <code className="text-foreground/80">
            Authorization: Bearer &lt;key&gt;
          </code>{" "}
          — instead of signing in through the dashboard. This is the
          reduced first slice of Module 8&apos;s Agent API surface.
        </p>

        <ApiKeyManager initialKeys={serializedKeys} />
      </main>
    </div>
  );
}
