import { NextResponse } from "next/server";
import { getUsdToInrRate } from "@/lib/fx";
import { getPaymentCapabilities } from "@/lib/payments";

export const dynamic = "force-dynamic";

export async function GET() {
  const [quote, capabilities] = await Promise.all([
    getUsdToInrRate(),
    Promise.resolve(getPaymentCapabilities()),
  ]);
  return NextResponse.json(
    {
      ...quote,
      ...capabilities,
    },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    },
  );
}
