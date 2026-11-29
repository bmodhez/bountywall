import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { authRateLimit, checkRateLimit, rateLimitHeaders } from "@/lib/rate-limit";
import { z } from "zod";

const magicLinkSchema = z.object({
  email: z.string().email("Please enter a valid email address"),
  next: z.string().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const ip = request.headers.get("x-forwarded-for") ?? "unknown";
    const rate = await checkRateLimit(authRateLimit, `auth:${ip}`, 10, 15 * 60_000);
    if (!rate.success) {
      return NextResponse.json(
        { error: "Too many sign-in attempts. Please wait a few minutes." },
        { status: 429, headers: rateLimitHeaders(rate) },
      );
    }

    const body = await request.json();
    const parsed = magicLinkSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid email" },
        { status: 400 },
      );
    }

    const supabase = await createClient();
    const origin =
      request.headers.get("origin") ??
      process.env.NEXT_PUBLIC_APP_URL ??
      "http://localhost:3000";
    const nextPath = parsed.data.next?.startsWith("/") ? parsed.data.next : "/";

    const { error } = await supabase.auth.signInWithOtp({
      email: parsed.data.email,
      options: {
        emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(nextPath)}`,
      },
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[Magic Link API]", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
