-- ─── Bounty Wall: Supabase RLS, Realtime & Storage Setup ──────────────────────
-- Run this after applying Drizzle migrations (`0000_*.sql`).

-- 1. Helper function to check admin role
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

-- 2. Enable Row Level Security on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.territories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.posters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bounty_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clicks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;

-- ─── Profiles Policies ─────────────────────────────────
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

-- ─── Territories Policies ──────────────────────────────
DROP POLICY IF EXISTS "Public read territories" ON public.territories;
CREATE POLICY "Public read territories"
  ON public.territories FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Admins manage territories" ON public.territories;
CREATE POLICY "Admins manage territories"
  ON public.territories FOR ALL
  USING (public.is_admin());

-- ─── Posters Policies ──────────────────────────────────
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

-- ─── Bounty Payments Policies ──────────────────────────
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

-- ─── Clicks Policies ───────────────────────────────────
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

-- ─── Events Policies ───────────────────────────────────
DROP POLICY IF EXISTS "Public read events" ON public.events;
CREATE POLICY "Public read events"
  ON public.events FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Admins manage events" ON public.events;
CREATE POLICY "Admins manage events"
  ON public.events FOR ALL
  USING (public.is_admin());

-- ─── Supabase Realtime Publication ─────────────────────
-- Enable Realtime for live dethroned/activity feed and poster updates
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

-- ─── Supabase Storage Bucket for Poster Logos ──────────
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'bountywall',
  'bountywall',
  true,
  1048576, -- 1 MB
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
