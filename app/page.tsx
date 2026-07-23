import { SiteHeader } from "@/components/SiteHeader";
import { getPlatformMetrics } from "@/lib/metrics";
import { getRecentAudits } from "@/lib/recentAudits";

const workflowSteps = [
  { label: "Paste Contract", detail: "A human or an agent submits an address." },
  { label: "Static Analysis", detail: "Deployed bytecode is inspected directly — opcode-level, not name-based." },
  { label: "Behavior Analysis", detail: "Live chain state — ownership, liquidity — is read, not inferred." },
  { label: "AI Security Intelligence", detail: "Evidence is explained in plain language. It is never the source of the verdict." },
  { label: "Trust Decision", detail: "A deterministic rules engine turns evidence into one verdict." },
  { label: "Audit Receipt", detail: "The verdict and evidence are hashed into a receipt." },
  { label: "X Layer Registry", detail: "The receipt hash is anchored on-chain — verifiable by anyone." },
  { label: "Dashboard & Agent API", detail: "Humans read the verdict. Agents parse structured JSON." },
];

type FeatureStatus = "live" | "soon";

const features: {
  title: string;
  description: string;
  status: FeatureStatus;
}[] = [
  {
    title: "AI Security Intelligence",
    description:
      "An AI layer explains every verdict in plain language. It interprets evidence — it never originates it.",
    status: "live",
  },
  {
    title: "Static Smart Contract Analysis",
    description:
      "Deployed bytecode is inspected directly for dangerous patterns — selfdestruct capability, delegatecall-based upgrade paths, active ownership.",
    status: "live",
  },
  {
    title: "Behavioral Risk Detection",
    description:
      "Liquidity locks, honeypot indicators, and trading-restriction signals, read live from chain and market state.",
    status: "soon",
  },
  {
    title: "Deterministic Trust Decision Engine",
    description:
      "One rules engine turns evidence into a verdict. The same evidence always produces the same decision — never a model's guess.",
    status: "live",
  },
  {
    title: "Verifiable Audit Receipts",
    description:
      "Every completed audit is hashed into a receipt reproducible by anyone holding it — not just AuditBuddy's own database.",
    status: "live",
  },
  {
    title: "X Layer Registry",
    description:
      "Receipt hashes are anchored on-chain, so a verdict can be checked independently, without trusting AuditBuddy's servers.",
    status: "live",
  },
  {
    title: "Agent API",
    description:
      "A Bearer-token API lets autonomous agents request audits directly — no dashboard, no session, no human in the loop.",
    status: "live",
  },
  {
    title: "Human Dashboard",
    description:
      "A focused workspace for pasting an address and reading a clear, evidence-backed verdict.",
    status: "live",
  },
  {
    title: "AI Agent Dashboard",
    description:
      "Structured, machine-readable responses designed for an agent to parse and act on directly — no HTML to scrape.",
    status: "live",
  },
  {
    title: "MCP Integration",
    description:
      "Register AuditBuddy as a Model Context Protocol tool source for agent orchestrators.",
    status: "soon",
  },
];

const builtWith: { name: string; status: FeatureStatus }[] = [
  { name: "OKX.AI", status: "live" },
  { name: "X Layer", status: "live" },
  { name: "Vercel", status: "live" },
  { name: "OpenZeppelin", status: "live" },
  { name: "IPFS", status: "soon" },
  { name: "Slither", status: "soon" },
];

function formatSeconds(seconds: number | null): string {
  if (seconds === null) return "—";
  if (seconds < 60) return `${seconds}s`;
  return `${Math.round(seconds / 60)}m`;
}

function shortAddress(address: string): string {
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

const verdictLabel: Record<string, { label: string; className: string }> = {
  SAFE_TO_PROCEED: { label: "SAFE TO PROCEED", className: "text-verdict-safe" },
  PROCEED_WITH_CAUTION: { label: "PROCEED WITH CAUTION", className: "text-verdict-caution" },
  DO_NOT_INTERACT: { label: "DO NOT INTERACT", className: "text-verdict-danger" },
};

export default async function Home() {
  const [metrics, recentAudits] = await Promise.all([
    getPlatformMetrics(),
    getRecentAudits(5),
  ]);

  return (
    <div className="flex flex-col min-h-full">
      <SiteHeader />

      <main className="flex-1">
        {/* Hero */}
        <section className="mx-auto max-w-6xl px-6 py-24">
          <div className="grid gap-16 lg:grid-cols-[1.1fr_0.7fr]">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.2em] text-accent mb-5">
                Security infrastructure for X Layer
              </p>
              <h1 className="font-mono text-4xl sm:text-5xl leading-[1.1] tracking-tight text-foreground text-balance">
                The Trust Infrastructure for
                <br />
                Autonomous On-Chain Transactions
              </h1>
              <p className="mt-6 text-base sm:text-lg leading-relaxed text-muted max-w-xl">
                AuditBuddy performs deterministic smart contract analysis before
                a human or an autonomous agent sends a transaction — combining
                static analysis and AI-generated explanation into one
                verifiable verdict, anchored on X Layer.
              </p>

              <div className="mt-9 flex flex-wrap items-center gap-4">
                <a
                  href="/dashboard"
                  className="rounded-md bg-accent px-5 py-3 text-sm font-medium text-[#04222a] hover:brightness-110 transition-all"
                >
                  Start Your First Audit
                </a>
                <a
                  href="#agent-api"
                  className="text-sm text-foreground border-b border-ink-line hover:border-accent-dim pb-0.5 transition-colors"
                >
                  Explore Agent API →
                </a>
              </div>
            </div>

            <div className="flex flex-col justify-center gap-6 border-l border-ink-line pl-8">
              <div>
                <p className="font-mono text-xs text-accent mb-1">01</p>
                <p className="text-sm text-foreground/90">
                  Deterministic verdicts — never a model&apos;s guess.
                </p>
              </div>
              <div>
                <p className="font-mono text-xs text-accent mb-1">02</p>
                <p className="text-sm text-foreground/90">
                  Every audit anchored on-chain — verifiable by anyone.
                </p>
              </div>
              <div>
                <p className="font-mono text-xs text-accent mb-1">03</p>
                <p className="text-sm text-foreground/90">
                  One security layer for humans and autonomous agents alike.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* About */}
        <section className="border-t border-ink-line">
          <div className="mx-auto max-w-4xl px-6 py-20">
            <h2 className="font-mono text-2xl text-foreground mb-6">
              Why contract verification is still hard
            </h2>
            <div className="space-y-4 text-base leading-relaxed text-muted">
              <p>
                Most on-chain risk isn&apos;t visible from a token name or a
                marketing page. Ownership isn&apos;t renounced. A delegatecall
                pattern still lets logic change after deployment. A contract
                that looks clean in a block explorer can still expose users
                to a single unresolved privilege.
              </p>
              <p>
                AuditBuddy checks the properties that actually matter — read
                directly from deployed bytecode and live chain state — and
                combines that evidence with AI-generated explanation to
                produce one verdict: proceed, proceed with caution, or
                don&apos;t interact.
              </p>
              <p>
                Every verdict is backed by a receipt anchored on X Layer, so
                the result isn&apos;t just claimed — it&apos;s verifiable by
                anyone, independent of AuditBuddy&apos;s own servers.
              </p>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="how-it-works" className="border-t border-ink-line">
          <div className="mx-auto max-w-6xl px-6 py-20">
            <h2 className="font-mono text-2xl text-foreground mb-2">How it works</h2>
            <p className="text-sm text-muted mb-10 max-w-xl">
              One pipeline, start to finish — the same for a human pasting an
              address and an agent calling the API.
            </p>
            <div className="grid gap-px bg-ink-line sm:grid-cols-2 lg:grid-cols-4 rounded-lg overflow-hidden border border-ink-line">
              {workflowSteps.map((step, i) => (
                <div key={step.label} className="bg-ink p-5">
                  <p className="font-mono text-xs text-accent mb-2">
                    {String(i + 1).padStart(2, "0")}
                  </p>
                  <p className="text-sm font-medium text-foreground mb-1.5">
                    {step.label}
                  </p>
                  <p className="text-xs text-muted leading-relaxed">{step.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Features */}
        <section id="agent-api" className="border-t border-ink-line">
          <div className="mx-auto max-w-6xl px-6 py-20">
            <h2 className="font-mono text-2xl text-foreground mb-2">Platform capabilities</h2>
            <p className="text-sm text-muted mb-10 max-w-xl">
              Built for both audiences from the start — every capability
              below is labeled honestly: live today, or on the roadmap.
            </p>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {features.map((feature) => (
                <div
                  key={feature.title}
                  className="rounded-lg border border-ink-line bg-ink-raised p-5"
                >
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-sm font-medium text-foreground">{feature.title}</p>
                    <span
                      className={`text-[10px] font-mono uppercase tracking-wide px-1.5 py-0.5 rounded border ${
                        feature.status === "live"
                          ? "border-accent-dim text-accent"
                          : "border-ink-line text-muted"
                      }`}
                    >
                      {feature.status === "live" ? "Live" : "Coming soon"}
                    </span>
                  </div>
                  <p className="text-xs text-muted leading-relaxed">
                    {feature.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Trust & ecosystem */}
        <section className="border-t border-ink-line">
          <div className="mx-auto max-w-6xl px-6 py-16">
            <h2 className="font-mono text-sm uppercase tracking-wide text-muted mb-6">
              Built with
            </h2>
            <div className="flex flex-wrap gap-x-8 gap-y-3">
              {builtWith.map((tech) => (
                <span key={tech.name} className="flex items-center gap-2">
                  <span className="font-mono text-sm text-foreground/80">{tech.name}</span>
                  {tech.status === "soon" && (
                    <span className="text-[10px] font-mono uppercase tracking-wide text-muted border border-ink-line rounded px-1.5 py-0.5">
                      planned
                    </span>
                  )}
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* Platform metrics — real data */}
        <section className="border-t border-ink-line">
          <div className="mx-auto max-w-6xl px-6 py-16">
            <h2 className="font-mono text-sm uppercase tracking-wide text-muted mb-8">
              Platform activity
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-8">
              <div>
                <p className="font-mono text-2xl text-foreground">{metrics.contractsAnalyzed}</p>
                <p className="text-xs text-muted mt-1">Contracts analyzed</p>
              </div>
              <div>
                <p className="font-mono text-2xl text-foreground">{metrics.scansProcessed}</p>
                <p className="text-xs text-muted mt-1">Scans processed</p>
              </div>
              <div>
                <p className="font-mono text-2xl text-foreground">{metrics.aiDecisionsGenerated}</p>
                <p className="text-xs text-muted mt-1">AI decisions generated</p>
              </div>
              <div>
                <p className="font-mono text-2xl text-foreground">{metrics.auditReceiptsGenerated}</p>
                <p className="text-xs text-muted mt-1">Audit receipts generated</p>
              </div>
              <div>
                <p className="font-mono text-2xl text-foreground">{metrics.registryAnchorsCreated}</p>
                <p className="text-xs text-muted mt-1">Registry anchors created</p>
              </div>
              <div>
                <p className="font-mono text-2xl text-foreground">
                  {formatSeconds(metrics.averageAnalysisSeconds)}
                </p>
                <p className="text-xs text-muted mt-1">Avg. analysis time</p>
              </div>
            </div>
          </div>
        </section>

        {/* Recent audits — real data */}
        <section className="border-t border-ink-line">
          <div className="mx-auto max-w-6xl px-6 py-16">
            <h2 className="font-mono text-2xl text-foreground mb-2">Recent audits</h2>
            <p className="text-sm text-muted mb-8 max-w-xl">
              Live activity from the platform — contract addresses only, no
              requester identity shown.
            </p>

            {recentAudits.length === 0 ? (
              <div className="rounded-md border border-ink-line bg-ink-raised px-5 py-6 max-w-xl">
                <p className="text-sm text-foreground">No audits yet.</p>
                <p className="text-xs text-muted mt-1">
                  Be the first —{" "}
                  <a href="/dashboard" className="text-accent hover:underline">
                    start an audit
                  </a>
                  .
                </p>
              </div>
            ) : (
              <div className="rounded-lg border border-ink-line overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-ink-line bg-ink-raised text-left text-xs text-muted uppercase tracking-wide">
                      <th className="px-4 py-3 font-medium">Contract</th>
                      <th className="px-4 py-3 font-medium">Verdict</th>
                      <th className="px-4 py-3 font-medium">Chain</th>
                      <th className="px-4 py-3 font-medium">Receipt</th>
                      <th className="px-4 py-3 font-medium">When</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentAudits.map((audit) => (
                      <tr key={`${audit.contractAddress}-${audit.createdAt}`} className="border-b border-ink-line last:border-0">
                        <td className="px-4 py-3 font-mono text-xs text-foreground/80">
                          {shortAddress(audit.contractAddress)}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs">
                          {audit.verdict ? (
                            <span className={verdictLabel[audit.verdict].className}>
                              {verdictLabel[audit.verdict].label}
                            </span>
                          ) : (
                            <span className="text-muted">pending</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-muted">X Layer testnet</td>
                        <td className="px-4 py-3 text-xs">
                          {audit.receiptStatus === "anchored" ? (
                            <span className="text-accent">anchored</span>
                          ) : (
                            <span className="text-muted">{audit.receiptStatus ?? "—"}</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-muted">
                          {new Date(audit.createdAt).toLocaleDateString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      </main>

      <footer className="border-t border-ink-line">
        <div className="mx-auto max-w-6xl px-6 py-8 text-xs text-muted/70">
          AuditBuddy — built for the OKX.AI Genesis Hackathon.
        </div>
      </footer>
    </div>
  );
}
