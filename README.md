# 🤠 Bounty Wall (`bountywall.lol`)

A Wild West–themed public leaderboard where founders and makers pay an advertising fee ("bounty") to pin their product's wanted poster onto a territory wall. Higher bounty, higher rank.

> **Note:** Bounties are advertising fees paid by product owners. Nothing is ever paid out to users.

---

## ✨ Features

- **Wild West Masonry Wall & Saloon Dark Mode**: Parchment & aged-paper CSS styling, nail & rope details, `Rye` + `DM Sans` typography via `next/font/google`, and Night Saloon dark mode.
- **12 Territories + Global Most Wanted**: AI, Developer Tools, Games, SEO, Marketing, Creators, SaaS, Design, Crypto, Education, Health, and Other (stored in Postgres so territories can be added dynamically).
- **Reign Timer & Hall of Fame**: Posters stay live for 7 days unless topped up or renewed. Expired `#1` champions enter the `/hall-of-fame`.
- **Live Dethroned Feed**: Supabase Realtime streams newly claimed posters, top-ups, and `#1` takeovers with a shake & `"DETHRONED!"` alert banner.
- **YouPI-PG Payment Gateway**: Integrated behind a swappable `PaymentProvider` interface (`/lib/payments`) for self-hosted UPI payments, HMAC-SHA256 webhook verification, idempotency, server-side race validation, and test-mode simulation.
- **Transactional & Digest Emails**: Resend + React Email templates for payment receipts, poster-live notices, expiring-soon alerts, dethronement alerts, and weekly top-3 digests.
- **Growth & SEO**: Dynamic `@vercel/og` wanted poster cards (`/api/og/[slug]`), embeddable SVG dofollow badges (`/badge/[slug].svg`), JSON-LD, dynamic `sitemap.xml`, and `robots.txt`.
- **Security & Moderation**: Upstash Redis sliding-window rate limiting, Cloudflare Turnstile on the claim form, DOMPurify text sanitization, HTTPS & blocklist URL validation, 1 MB PNG/JPEG/WebP upload enforcement, and an `/admin` moderation queue with takedown + refund.

---

## 🧱 Tech Stack

- **Framework**: Next.js (App Router, TypeScript strict mode)
- **Styling**: Tailwind CSS + shadcn/ui primitives + Framer Motion
- **Database / Auth / Realtime / Storage**: Supabase (Postgres, RLS, Realtime, Magic Link + Google OAuth, Storage)
- **ORM & Migrations**: Drizzle ORM + `drizzle-kit`
- **Payments**: [YouPI-PG](https://github.com/youpi-pg/YouPI-PG) behind `/lib/payments/types.ts`
- **Email**: Resend + React Email (`/emails`)
- **Rate Limiting & Bot Protection**: Upstash Redis (`@upstash/ratelimit`) + Cloudflare Turnstile
- **Testing**: Vitest (unit tests) + Playwright (E2E happy path)

---

## 🚀 Setup Guide

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env.local` and fill in your credentials:

```bash
cp .env.example .env.local
```

Key variables:
- `NEXT_PUBLIC_SUPABASE_URL` & `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` & `DATABASE_URL`
- `YOUPI_PG_BASE_URL`, `YOUPI_PG_API_KEY`, `YOUPI_PG_WEBHOOK_SECRET` (or `PAYMENT_TEST_MODE=true` for local testing)
- `RESEND_API_KEY` & `RESEND_FROM_EMAIL`
- `UPSTASH_REDIS_REST_URL` & `UPSTASH_REDIS_REST_TOKEN`
- `NEXT_PUBLIC_TURNSTILE_SITE_KEY` & `TURNSTILE_SECRET_KEY`
- `CRON_SECRET`, `NEXT_PUBLIC_APP_URL`, `ADMIN_EMAILS`

### 3. Supabase Project Setup

1. Create a project at [supabase.com](https://supabase.com).
2. Enable **Email (Magic Link)** and **Google OAuth** in **Authentication → Providers**, adding `${NEXT_PUBLIC_APP_URL}/auth/callback` to Redirect URLs.
3. Create the schema, RLS policies, Realtime publication, and Storage bucket using **either**:
   - **Option A (Supabase SQL Editor — quickest)**: Paste and run [db/supabase-setup.sql](db/supabase-setup.sql) once in the **Supabase SQL Editor**.
   - **Option B (Drizzle CLI)**:
     ```bash
     npm run db:migrate
     ```
     Then run `db/migrations/0001_supabase_rls_realtime.sql` in the **Supabase SQL Editor** (it must run *after* `0000_simple_tinkerer.sql` creates the tables).
4. Seed the 12 territories, 30 live posters, and Hall of Fame legends:
   ```bash
   npm run db:seed
   ```

### 4. YouPI-PG Setup (Payments & Test Mode)

Bounty Wall uses your self-hosted **YouPI-PG** instance via `YoupiPGProvider` in `lib/payments/youpi-pg.ts`:
- Orders are created server-side via `POST /api/v1/orders` (`payment_method: "UPI"`).
- Configure YouPI-PG's webhook URL to `${NEXT_PUBLIC_APP_URL}/api/webhooks/payments`.
- **UPI Settlement Rule**: `OBSERVED_SUCCESS` events are logged without activating listings; posters only go live on `RECONCILED` (verified bank settlement) or `SUCCESS` (COD) after HMAC-SHA256 verification and server-side rank/race re-validation.
- **Test Mode**: Set `PAYMENT_TEST_MODE=true` (or omit `YOUPI_PG_BASE_URL`) to route checkouts through `/checkout/test`, which lets you simulate signed `RECONCILED` / `FAILED` webhooks locally.

### 5. Resend, Upstash & Cloudflare Turnstile

- **Resend**: Verify your sending domain (`bountywall.lol`) in Resend and set `RESEND_API_KEY`.
- **Upstash**: Create a Redis database and set `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` for claim (`5/hr`), click (`30/min`), and auth (`10/15m`) rate limits.
- **Cloudflare Turnstile**: Create a Turnstile widget and set `NEXT_PUBLIC_TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY`.

### 6. Run Locally

```bash
npm run dev
```

---

## 🧪 Testing

### Unit Tests (Vitest — Ranking & Bounty Rules)

```bash
npm test
```

### E2E Happy-Path Test (Playwright)

Ensure Chromium is installed (`npx playwright install chromium`), build the app (`npm run build`), then run:

```bash
npm run test:e2e
```

Playwright launches the Next.js server in `BOUNTYWALL_TEST_MODE=true` + `PAYMENT_TEST_MODE=true`, completes the multi-step `/post` form (with logo upload), simulates a signed YouPI-PG `RECONCILED` UPI checkout, and verifies the poster ranks `#1` on `/territory/ai` and appears on `/`.

---

## ☁️ Vercel Deployment & Cron

1. Push the repo to GitHub and import it in Vercel.
2. Add all environment variables from `.env.example` in Vercel Project Settings.
3. `vercel.json` configures three scheduled Vercel Cron routes (authenticated with `Authorization: Bearer $CRON_SECRET`):
   - `/api/cron/expire` (`0 */6 * * *`) — expires posters past 7 days
   - `/api/cron/reminders` (`0 */4 * * *`) — sends 24h expiry reminder emails
   - `/api/cron/digest` (`0 9 * * 1`) — sends Monday weekly top-3 territory digest
