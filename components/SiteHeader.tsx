import Link from "next/link";
import { AuthButton } from "./AuthButton";
import { auth } from "@/auth";

export async function SiteHeader() {
  const session = await auth();
  const isSignedIn = Boolean(session?.user);

  return (
    <header className="border-b border-ink-line">
      <div className="mx-auto max-w-6xl px-6 h-16 flex items-center justify-between">
        <Link href="/" className="font-mono text-sm tracking-tight text-foreground">
          AuditBuddy
        </Link>
        <nav className="flex items-center gap-6 text-sm text-muted">
          <Link href="/#how-it-works" className="hover:text-foreground transition-colors">
            How it works
          </Link>
          <Link href="/#agent-api" className="hover:text-foreground transition-colors">
            Agent API
          </Link>
          {isSignedIn && (
            <Link href="/account" className="hover:text-foreground transition-colors">
              Account
            </Link>
          )}
          <Link
            href="/dashboard"
            className="rounded-md bg-accent px-3 py-1.5 text-[#04222a] font-medium hover:brightness-110 transition-all"
          >
            {isSignedIn ? "Dashboard" : "Start Your First Audit"}
          </Link>
          <AuthButton />
        </nav>
      </div>
    </header>
  );
}
