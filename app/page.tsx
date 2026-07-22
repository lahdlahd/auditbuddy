import { ScanForm } from "@/components/ScanForm";
import { AuthButton } from "@/components/AuthButton";
import { auth } from "@/auth";

const badges = [
  "Built for OKX.AI",
  "Powered by X Layer",
  "AI-Powered Analysis",
  "Static Security Analysis",
  "Behavioral Intelligence",
  "Explainable Decisions",
  "On-Chain Audit Receipts",
  "Agent-Ready API",
];

const sampleChecks = [
  { label: "Ownership renouncement", state: "PASS" },
  { label: "Liquidity lock", state: "PASS" },
  { label: "Reentrancy patterns", state: "PASS" },
  { label: "Hidden taxation", state: "PASS" },
  { label: "Proxy upgrade authority", state: "PASS" },
];

export default async function Home() {
  const session = await auth();
  const isSignedIn = Boolean(session?.user);

  return (
    <div className="flex flex-col min-h-full">
      {/* Top nav */}
      <header className="border-b border-ink-line">
        <div className="mx-auto max-w-6xl px-6 h-16 flex items-center justify-between">
          <span className="font-mono text-sm tracking-tight text-foreground">
            AuditBuddy
          </span>
          <nav className="flex items-center gap-6 text-sm text-muted">
            <a href="#pricing" className="hover:text-foreground transition-colors">
              Pricing
            </a>
            <a href="#docs" className="hover:text-foreground transition-colors">
              Docs
            </a>
            {isSignedIn && (
              <a href="/account" className="hover:text-foreground transition-colors">
                Account
              </a>
            )}
            <AuthButton />
          </nav>
        </div>
      </header>

      {/* Hero */}
      <main className="flex-1">
        <section className="mx-auto max-w-6xl px-6 py-20 grid gap-16 lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
          {/* Left: thesis */}
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-accent mb-5">
              AI Security Copilot
            </p>
            <h1 className="font-mono text-4xl sm:text-5xl leading-[1.08] tracking-tight text-foreground text-balance">
              For Autonomous
              <br />
              On-Chain Transactions
            </h1>
            <p className="mt-6 text-base sm:text-lg leading-relaxed text-muted max-w-xl">
              AuditBuddy helps both humans and autonomous AI agents analyze
              smart contracts before interacting with them. By combining
              static analysis, behavioral intelligence, AI-powered
              explanations, and on-chain verification, AuditBuddy delivers
              clear, evidence-backed security decisions on X Layer.
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-4">
              <a
                href="#analyze"
                className="rounded-md bg-accent px-5 py-3 text-sm font-medium text-[#04222a] hover:brightness-110 transition-all"
              >
                Analyze Smart Contract
              </a>
              <a
                href="#docs"
                className="text-sm text-foreground border-b border-ink-line hover:border-accent-dim pb-0.5 transition-colors"
              >
                View Documentation →
              </a>
            </div>

            <ul className="mt-12 flex flex-wrap gap-x-5 gap-y-2">
              {badges.map((badge) => (
                <li
                  key={badge}
                  className="flex items-center gap-1.5 text-xs text-muted"
                >
                  <span className="text-accent">✓</span>
                  {badge}
                </li>
              ))}
            </ul>
          </div>

          {/* Right: signature element — the Evidence Card */}
          <div className="relative">
            <div className="relative overflow-hidden rounded-lg border border-ink-line bg-ink-raised font-mono text-sm">
              <div
                className="pointer-events-none absolute inset-x-0 h-24 bg-gradient-to-b from-accent/0 via-accent/10 to-accent/0 scan-sweep"
                aria-hidden="true"
              />

              <div className="flex items-center justify-between border-b border-ink-line px-5 py-3">
                <span className="text-muted text-xs">Sample Evidence Summary</span>
                <span className="rounded border border-accent-dim px-2 py-0.5 text-[11px] text-accent">
                  Illustrative
                </span>
              </div>

              <div className="px-5 py-4 space-y-2.5">
                {sampleChecks.map((check) => (
                  <div
                    key={check.label}
                    className="flex items-center justify-between text-[13px]"
                  >
                    <span className="text-foreground/90">{check.label}</span>
                    <span className="text-verdict-safe">{check.state}</span>
                  </div>
                ))}
              </div>

              <div className="border-t border-ink-line px-5 py-4">
                <div className="flex items-center justify-between text-[13px]">
                  <span className="text-muted">Verdict</span>
                  <span className="text-verdict-safe font-medium">
                    SAFE TO PROCEED
                  </span>
                </div>
                <div className="mt-3 flex items-center justify-between text-[11px] text-muted/80">
                  <span>Receipt Hash</span>
                  <span>0x8f2a…c19d</span>
                </div>
              </div>
            </div>
            <p className="mt-3 text-center text-xs text-muted/70">
              Every completed audit produces a receipt like this — verifiable
              on X Layer, not just claimed.
            </p>
          </div>
        </section>

        <ScanForm isSignedIn={isSignedIn} />
      </main>

      <footer className="border-t border-ink-line">
        <div className="mx-auto max-w-6xl px-6 py-8 text-xs text-muted/70">
          AuditBuddy — built for the OKX.AI Genesis Hackathon.
        </div>
      </footer>
    </div>
  );
}
