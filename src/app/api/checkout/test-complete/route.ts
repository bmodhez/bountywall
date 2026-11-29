import { NextRequest, NextResponse } from "next/server";
import { isPaymentTestMode, signTestWebhook } from "@/lib/payments";
import { POST as webhookHandler } from "@/app/api/webhooks/payments/route";

/**
 * Triggers a signed YouPI-PG webhook simulation in test mode only.
 */
export async function POST(request: NextRequest) {
  if (!isPaymentTestMode()) {
    return NextResponse.json(
      { error: "Test checkout endpoint is disabled in production mode" },
      { status: 403 },
    );
  }

  try {
    const body = (await request.json()) as {
      orderId: string;
      status: "RECONCILED" | "FAILED";
    };

    const payload = JSON.stringify({
      event: body.status,
      status: body.status,
      order_id: body.orderId,
      payment_id: `UTR_TEST_${Date.now()}`,
      utr: `UTR${Math.floor(100000000 + Math.random() * 900000000)}`,
    });

    const signature = signTestWebhook(payload);

    // Invoke the real webhook handler directly with the signed request
    const webhookReq = new NextRequest(
      new URL("/api/webhooks/payments", request.url),
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-gateway-signature": signature,
          "x-gateway-delivery-id": `test_${Date.now()}`,
        },
        body: payload,
      },
    );

    const response = await webhookHandler(webhookReq);
    const data = await response.json();

    return NextResponse.json(data, { status: response.status });
  } catch (error) {
    console.error("[Test Complete Error]", error);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
