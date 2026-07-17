import { NextResponse } from "next/server";

// Liveness check only — no auth required (Module 8 §5.2 /v1/health).
// This will move to /v1/health under apps/agent-api once that split happens
// (Module 12 §1.3); for this skeleton deploy it lives alongside the
// dashboard app.
export async function GET() {
  return NextResponse.json({
    status: "ok",
    service: "auditbuddy-web",
    timestamp: new Date().toISOString(),
  });
}
