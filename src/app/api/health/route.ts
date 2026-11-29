import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db, isDatabaseConfigured, isTestMode } from "@/lib/db";
import { getPaymentCapabilities } from "@/lib/payments";

export const dynamic = "force-dynamic";

export async function GET() {
  const payment = getPaymentCapabilities();
  let database: "ok" | "unconfigured" | "error" = isDatabaseConfigured
    ? "ok"
    : "unconfigured";

  if (!isTestMode() && isDatabaseConfigured) {
    try {
      await db.execute(sql`SELECT 1`);
    } catch {
      database = "error";
    }
  }

  const ok = isTestMode() || database === "ok";
  return NextResponse.json(
    {
      ok,
      mode: isTestMode() ? "test" : "production",
      database,
      paymentProvider: payment.activeProvider,
      dodoEnabled: payment.dodoEnabled,
      timestamp: new Date().toISOString(),
    },
    { status: ok ? 200 : 503 },
  );
}
