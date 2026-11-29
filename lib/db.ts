import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "@/db/schema";

const rawConnectionString = process.env.DATABASE_URL?.trim();

// Vercel Serverless Functions open many short-lived instances concurrently:
// upgrade Supabase Session Pooler (:5432) to Transaction Pooler (:6543) to
// avoid MaxClientsInSessionMode errors (safe with prepare: false below).
const connectionString =
  rawConnectionString &&
  process.env.VERCEL &&
  rawConnectionString.includes(".pooler.supabase.com:5432/")
    ? rawConnectionString.replace(
        ".pooler.supabase.com:5432/",
        ".pooler.supabase.com:6543/",
      )
    : rawConnectionString;

export const isDatabaseConfigured = Boolean(
  connectionString && connectionString.length > 0,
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
      idle_timeout: process.env.VERCEL ? 10 : 20,
      connect_timeout: 15,
      prepare: false, // Required for Supabase PgBouncer / Transaction Pooler stability & lower latency
      fetch_types: false, // Prevents pg_type introspection deadlocks against Supavisor :6543
      max_pipeline: 1, // Disables pipelining which stalls Supavisor :6543 under concurrent Promise.all calls
      ssl: isSupabaseHost ? "require" : undefined,
    })
  : null;

export const db = queryClient
  ? drizzle(queryClient, { schema })
  : (null as unknown as ReturnType<typeof drizzle<typeof schema>>);

export type Database = typeof db;
