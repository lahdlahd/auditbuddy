import { NextResponse } from "next/server";
import { getPaymentQuote } from "@/lib/payments";

// Public, no auth required — a quote isn't sensitive, and the frontend
// needs this before a user is necessarily even signed in (Module 8 §5.2's
// "no-auth" read endpoints pattern, e.g. /v1/health).
export async function GET() {
  try {
    const quote = getPaymentQuote();
    return NextResponse.json(quote);
  } catch {
    return NextResponse.json(
      { code: "PRICING_UNAVAILABLE", message: "Payment gateway is not configured yet." },
      { status: 503 }
    );
  }
}
