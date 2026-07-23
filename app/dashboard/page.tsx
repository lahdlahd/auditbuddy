import { auth } from "@/auth";
import { SiteHeader } from "@/components/SiteHeader";
import { ScanForm } from "@/components/ScanForm";

export default async function DashboardPage() {
  const session = await auth();
  const isSignedIn = Boolean(session?.user);

  return (
    <div className="flex flex-col min-h-full">
      <SiteHeader />

      <main className="flex-1">
        <section className="mx-auto max-w-6xl px-6 pt-16 pb-8">
          <h1 className="font-mono text-2xl text-foreground mb-2">Dashboard</h1>
          <p className="text-sm text-muted max-w-xl">
            Submit a contract for analysis. Every completed audit produces a
            receipt anchored on X Layer — verifiable independently of
            AuditBuddy&apos;s own servers.
          </p>
        </section>

        <ScanForm isSignedIn={isSignedIn} />
      </main>
    </div>
  );
}
