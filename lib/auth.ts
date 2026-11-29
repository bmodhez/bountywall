import { db, isDatabaseConfigured, isTestMode } from "@/lib/db";
import { profiles } from "@/db/schema";
import { eq } from "drizzle-orm";
import { createClient } from "@/lib/supabase/server";
import { readTestStore } from "@/lib/test-store";
import type { Profile } from "@/db/types";

function isAdminEmail(email: string): boolean {
  const adminList = (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return adminList.includes(email.toLowerCase());
}

/**
 * Get or create the authenticated user's profile.
 * In test mode, returns the seeded test profile.
 */
export async function getCurrentProfile(): Promise<Profile | null> {
  if (isTestMode()) {
    const store = readTestStore();
    return store.profiles[0] ?? null;
  }

  if (!isDatabaseConfigured) return null;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const [existing] = await db
    .select()
    .from(profiles)
    .where(eq(profiles.authId, user.id))
    .limit(1);

  const email = user.email ?? "";
  const shouldBeAdmin = isAdminEmail(email);

  if (existing) {
    if (shouldBeAdmin && existing.role !== "admin") {
      const [updated] = await db
        .update(profiles)
        .set({ role: "admin" })
        .where(eq(profiles.id, existing.id))
        .returning();
      return updated;
    }
    return existing;
  }

  const [created] = await db
    .insert(profiles)
    .values({
      authId: user.id,
      email,
      name: (user.user_metadata?.full_name as string) ?? null,
      avatarUrl: (user.user_metadata?.avatar_url as string) ?? null,
      role: shouldBeAdmin ? "admin" : "user",
    })
    .returning();

  return created;
}

const PUBLIC_GUEST_AUTH_ID = "public-guest-founder";

/**
 * Resolve current logged-in profile if present, or fall back to a shared
 * public founder profile so claims can proceed without mandatory sign-in.
 */
export async function getOrCreateClaimProfile(): Promise<Profile | null> {
  const existing = await getCurrentProfile();
  if (existing) return existing;

  if (!isDatabaseConfigured) return null;

  await db
    .insert(profiles)
    .values({
      authId: PUBLIC_GUEST_AUTH_ID,
      email: "founders@bountywall.lol",
      name: "Public Founder",
      role: "user",
    })
    .onConflictDoNothing();

  const [guest] = await db
    .select()
    .from(profiles)
    .where(eq(profiles.authId, PUBLIC_GUEST_AUTH_ID))
    .limit(1);

  return guest ?? null;
}
