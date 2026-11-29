import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "@/db/schema";

const connectionString = process.env.DATABASE_URL;

export const isDatabaseConfigured = Boolean(
  connectionString && connectionString.trim().length > 0,
);

export const isTestMode = (): boolean =>
  process.env.BOUNTYWALL_TEST_MODE === "true";

// Create Postgres client only when DATABASE_URL is configured
const isSupabaseHost = Boolean(
  connectionString &&
    (connectionString.includes("supabase.co") ||
      connectionString.includes("supabase.com")),
);

const queryClient = isDatabaseConfigured
  ? postgres(connectionString!, {
      max: process.env.VERCEL ? 3 : 10,
      idle_timeout: 20,
      connect_timeout: 15,
      prepare: false, // Required for Supabase PgBouncer / Session Pooler stability & lower latency
      ssl: isSupabaseHost ? "require" : undefined,
    })
  : null;

export const db = queryClient
  ? drizzle(queryClient, { schema })
  : (null as unknown as ReturnType<typeof drizzle<typeof schema>>);

export type Database = typeof db;
