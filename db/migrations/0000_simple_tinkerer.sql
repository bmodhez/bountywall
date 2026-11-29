CREATE TYPE "public"."event_type" AS ENUM('claimed', 'dethroned', 'topped_up', 'expired', 'rejected', 'renewed');--> statement-breakpoint
CREATE TYPE "public"."payment_status" AS ENUM('pending', 'paid', 'failed', 'refunded');--> statement-breakpoint
CREATE TYPE "public"."poster_status" AS ENUM('pending', 'live', 'expired', 'rejected');--> statement-breakpoint
CREATE TYPE "public"."user_role" AS ENUM('user', 'admin');--> statement-breakpoint
CREATE TABLE "bounty_payments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"poster_id" uuid NOT NULL,
	"amount_cents" integer NOT NULL,
	"currency" varchar(3) DEFAULT 'INR' NOT NULL,
	"provider" varchar(50) DEFAULT 'youpi-pg' NOT NULL,
	"provider_payment_id" text,
	"provider_order_id" text,
	"payment_type" varchar(20) DEFAULT 'claim' NOT NULL,
	"target_rank" integer,
	"expected_min_cents" integer,
	"status" "payment_status" DEFAULT 'pending' NOT NULL,
	"metadata" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "bounty_payments_provider_payment_id_unique" UNIQUE("provider_payment_id")
);
--> statement-breakpoint
CREATE TABLE "clicks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"poster_id" uuid NOT NULL,
	"referrer" text,
	"country" varchar(2),
	"ip_hash" varchar(64),
	"user_agent" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"type" "event_type" NOT NULL,
	"poster_id" uuid,
	"territory_id" uuid,
	"meta" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "posters" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" uuid NOT NULL,
	"territory_id" uuid NOT NULL,
	"slug" varchar(200) NOT NULL,
	"name" varchar(100) NOT NULL,
	"tagline" varchar(200) NOT NULL,
	"description" text,
	"url" text NOT NULL,
	"logo_url" text,
	"status" "poster_status" DEFAULT 'pending' NOT NULL,
	"current_bounty_cents" integer DEFAULT 0 NOT NULL,
	"total_paid_cents" integer DEFAULT 0 NOT NULL,
	"click_count" integer DEFAULT 0 NOT NULL,
	"is_sheriff_pick" boolean DEFAULT false NOT NULL,
	"was_top_one" boolean DEFAULT false NOT NULL,
	"live_at" timestamp with time zone,
	"expires_at" timestamp with time zone,
	"expiry_reminder_sent_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "posters_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "profiles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"auth_id" text NOT NULL,
	"email" text NOT NULL,
	"name" text,
	"avatar_url" text,
	"role" "user_role" DEFAULT 'user' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "profiles_auth_id_unique" UNIQUE("auth_id")
);
--> statement-breakpoint
CREATE TABLE "territories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" varchar(50) NOT NULL,
	"name" varchar(100) NOT NULL,
	"icon" varchar(10) NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "territories_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
ALTER TABLE "bounty_payments" ADD CONSTRAINT "bounty_payments_poster_id_posters_id_fk" FOREIGN KEY ("poster_id") REFERENCES "public"."posters"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clicks" ADD CONSTRAINT "clicks_poster_id_posters_id_fk" FOREIGN KEY ("poster_id") REFERENCES "public"."posters"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_poster_id_posters_id_fk" FOREIGN KEY ("poster_id") REFERENCES "public"."posters"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_territory_id_territories_id_fk" FOREIGN KEY ("territory_id") REFERENCES "public"."territories"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "posters" ADD CONSTRAINT "posters_owner_id_profiles_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "posters" ADD CONSTRAINT "posters_territory_id_territories_id_fk" FOREIGN KEY ("territory_id") REFERENCES "public"."territories"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_payments_poster" ON "bounty_payments" USING btree ("poster_id");--> statement-breakpoint
CREATE INDEX "idx_payments_provider_id" ON "bounty_payments" USING btree ("provider_payment_id");--> statement-breakpoint
CREATE INDEX "idx_clicks_poster" ON "clicks" USING btree ("poster_id");--> statement-breakpoint
CREATE INDEX "idx_clicks_created" ON "clicks" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "idx_clicks_dedupe" ON "clicks" USING btree ("poster_id","ip_hash");--> statement-breakpoint
CREATE INDEX "idx_events_type" ON "events" USING btree ("type");--> statement-breakpoint
CREATE INDEX "idx_events_created" ON "events" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "idx_events_poster" ON "events" USING btree ("poster_id");--> statement-breakpoint
CREATE INDEX "idx_posters_territory_rank" ON "posters" USING btree ("territory_id","status","current_bounty_cents");--> statement-breakpoint
CREATE INDEX "idx_posters_status" ON "posters" USING btree ("status");--> statement-breakpoint
CREATE INDEX "idx_posters_owner" ON "posters" USING btree ("owner_id");--> statement-breakpoint
CREATE INDEX "idx_posters_slug" ON "posters" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "idx_posters_expires" ON "posters" USING btree ("expires_at");