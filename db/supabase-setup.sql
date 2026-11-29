-- ─── Bounty Wall: Complete Supabase Setup SQL (Schema + RLS + Realtime + Storage) ───
-- Safe to run directly in the Supabase SQL Editor (idempotent).

-- 1. Enums
DO $$ BEGIN
  CREATE TYPE "public"."event_type" AS ENUM('claimed', 'dethroned', 'topped_up', 'expired', 'rejected', 'renewed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "public"."payment_status" AS ENUM('pending', 'paid', 'failed', 'refunded');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "public"."poster_status" AS ENUM('pending', 'live', 'expired', 'rejected');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "public"."user_role" AS ENUM('user', 'admin');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 2. Tables
CREATE TABLE IF NOT EXISTS "public"."profiles" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "auth_id" text NOT NULL UNIQUE,
  "email" text NOT NULL,
  "name" text,
  "avatar_url" text,
  "role" "public"."user_role" DEFAULT 'user' NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "public"."territories" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "slug" varchar(50) NOT NULL UNIQUE,
  "name" varchar(100) NOT NULL,
  "icon" varchar(10) NOT NULL,
  "sort_order" integer DEFAULT 0 NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "public"."posters" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "owner_id" uuid NOT NULL REFERENCES "public"."profiles"("id") ON DELETE cascade,
  "territory_id" uuid NOT NULL REFERENCES "public"."territories"("id") ON DELETE restrict,
  "slug" varchar(200) NOT NULL UNIQUE,
  "name" varchar(100) NOT NULL,
  "tagline" varchar(200) NOT NULL,
  "description" text,
  "url" text NOT NULL,
  "logo_url" text,
  "status" "public"."poster_status" DEFAULT 'pending' NOT NULL,
  "current_bounty_cents" integer DEFAULT 0 NOT NULL,
  "total_paid_cents" integer DEFAULT 0 NOT NULL,
  "click_count" integer DEFAULT 0 NOT NULL,
  "is_sheriff_pick" boolean DEFAULT false NOT NULL,
  "was_top_one" boolean DEFAULT false NOT NULL,
  "live_at" timestamp with time zone,
  "expires_at" timestamp with time zone,
  "expiry_reminder_sent_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "public"."bounty_payments" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "poster_id" uuid NOT NULL REFERENCES "public"."posters"("id") ON DELETE cascade,
  "amount_cents" integer NOT NULL,
  "currency" varchar(3) DEFAULT 'USD' NOT NULL,
  "provider" varchar(50) DEFAULT 'youpi-pg' NOT NULL,
  "provider_payment_id" text UNIQUE,
  "provider_order_id" text,
  "payment_type" varchar(20) DEFAULT 'claim' NOT NULL,
  "target_rank" integer,
  "expected_min_cents" integer,
  "status" "public"."payment_status" DEFAULT 'pending' NOT NULL,
  "metadata" jsonb,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "public"."clicks" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "poster_id" uuid NOT NULL REFERENCES "public"."posters"("id") ON DELETE cascade,
  "referrer" text,
  "country" varchar(2),
  "ip_hash" varchar(64),
  "user_agent" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "public"."events" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "type" "public"."event_type" NOT NULL,
  "poster_id" uuid REFERENCES "public"."posters"("id") ON DELETE set null,
  "territory_id" uuid REFERENCES "public"."territories"("id") ON DELETE set null,
  "meta" jsonb,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

-- 3. Indexes
CREATE INDEX IF NOT EXISTS "idx_payments_poster" ON "public"."bounty_payments" USING btree ("poster_id");
CREATE INDEX IF NOT EXISTS "idx_payments_provider_id" ON "public"."bounty_payments" USING btree ("provider_payment_id");
CREATE INDEX IF NOT EXISTS "idx_clicks_poster" ON "public"."clicks" USING btree ("poster_id");
CREATE INDEX IF NOT EXISTS "idx_clicks_created" ON "public"."clicks" USING btree ("created_at");
CREATE INDEX IF NOT EXISTS "idx_clicks_dedupe" ON "public"."clicks" USING btree ("poster_id","ip_hash");
CREATE INDEX IF NOT EXISTS "idx_events_type" ON "public"."events" USING btree ("type");
CREATE INDEX IF NOT EXISTS "idx_events_created" ON "public"."events" USING btree ("created_at");
CREATE INDEX IF NOT EXISTS "idx_events_poster" ON "public"."events" USING btree ("poster_id");
CREATE INDEX IF NOT EXISTS "idx_posters_territory_rank" ON "public"."posters" USING btree ("territory_id","status","current_bounty_cents");
CREATE INDEX IF NOT EXISTS "idx_posters_status" ON "public"."posters" USING btree ("status");
CREATE INDEX IF NOT EXISTS "idx_posters_owner" ON "public"."posters" USING btree ("owner_id");
CREATE INDEX IF NOT EXISTS "idx_posters_slug" ON "public"."posters" USING btree ("slug");
CREATE INDEX IF NOT EXISTS "idx_posters_expires" ON "public"."posters" USING btree ("expires_at");

-- 4. Helper Function for Admin Role Check
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE auth_id = auth.uid()::text AND role = 'admin'
  );
$$;

-- 5. Enable Row Level Security
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.territories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.posters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bounty_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clicks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;

-- Profiles Policies
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
CREATE POLICY "Users can view own profile"
  ON public.profiles FOR SELECT
  USING (auth_id = auth.uid()::text OR public.is_admin());

DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE
  USING (auth_id = auth.uid()::text)
  WITH CHECK (auth_id = auth.uid()::text);

DROP POLICY IF EXISTS "Admins have full access to profiles" ON public.profiles;
CREATE POLICY "Admins have full access to profiles"
  ON public.profiles FOR ALL
  USING (public.is_admin());

-- Territories Policies
DROP POLICY IF EXISTS "Public read territories" ON public.territories;
CREATE POLICY "Public read territories"
  ON public.territories FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Admins manage territories" ON public.territories;
CREATE POLICY "Admins manage territories"
  ON public.territories FOR ALL
  USING (public.is_admin());

-- Posters Policies
DROP POLICY IF EXISTS "Public read live and expired hall of fame posters" ON public.posters;
CREATE POLICY "Public read live and expired hall of fame posters"
  ON public.posters FOR SELECT
  USING (
    status = 'live'
    OR (status = 'expired' AND was_top_one = true)
    OR owner_id IN (SELECT id FROM public.profiles WHERE auth_id = auth.uid()::text)
    OR public.is_admin()
  );

DROP POLICY IF EXISTS "Owners can insert own posters" ON public.posters;
CREATE POLICY "Owners can insert own posters"
  ON public.posters FOR INSERT
  WITH CHECK (
    owner_id IN (SELECT id FROM public.profiles WHERE auth_id = auth.uid()::text)
  );

DROP POLICY IF EXISTS "Owners can edit own posters" ON public.posters;
CREATE POLICY "Owners can edit own posters"
  ON public.posters FOR UPDATE
  USING (
    owner_id IN (SELECT id FROM public.profiles WHERE auth_id = auth.uid()::text)
    OR public.is_admin()
  )
  WITH CHECK (
    owner_id IN (SELECT id FROM public.profiles WHERE auth_id = auth.uid()::text)
    OR public.is_admin()
  );

DROP POLICY IF EXISTS "Admins have full access to posters" ON public.posters;
CREATE POLICY "Admins have full access to posters"
  ON public.posters FOR ALL
  USING (public.is_admin());

-- Bounty Payments Policies
DROP POLICY IF EXISTS "Owners can view own poster payments" ON public.bounty_payments;
CREATE POLICY "Owners can view own poster payments"
  ON public.bounty_payments FOR SELECT
  USING (
    poster_id IN (
      SELECT p.id FROM public.posters p
      JOIN public.profiles pr ON p.owner_id = pr.id
      WHERE pr.auth_id = auth.uid()::text
    )
    OR public.is_admin()
  );

DROP POLICY IF EXISTS "Admins manage payments" ON public.bounty_payments;
CREATE POLICY "Admins manage payments"
  ON public.bounty_payments FOR ALL
  USING (public.is_admin());

-- Clicks Policies
DROP POLICY IF EXISTS "Owners can view clicks on own posters" ON public.clicks;
CREATE POLICY "Owners can view clicks on own posters"
  ON public.clicks FOR SELECT
  USING (
    poster_id IN (
      SELECT p.id FROM public.posters p
      JOIN public.profiles pr ON p.owner_id = pr.id
      WHERE pr.auth_id = auth.uid()::text
    )
    OR public.is_admin()
  );

-- Events Policies
DROP POLICY IF EXISTS "Public read events" ON public.events;
CREATE POLICY "Public read events"
  ON public.events FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Admins manage events" ON public.events;
CREATE POLICY "Admins manage events"
  ON public.events FOR ALL
  USING (public.is_admin());

-- 6. Enable Supabase Realtime
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'events'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.events;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'posters'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.posters;
  END IF;
END $$;

-- 7. Supabase Storage Bucket for Poster Logos
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'bountywall',
  'bountywall',
  true,
  1048576,
  ARRAY['image/png', 'image/jpeg', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Public read poster logos" ON storage.objects;
CREATE POLICY "Public read poster logos"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'bountywall');

DROP POLICY IF EXISTS "Authenticated users upload poster logos" ON storage.objects;
CREATE POLICY "Authenticated users upload poster logos"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'bountywall' AND auth.role() = 'authenticated');
