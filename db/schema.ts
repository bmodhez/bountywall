import {
  pgTable,
  uuid,
  text,
  integer,
  timestamp,
  jsonb,
  index,
  pgEnum,
  varchar,
  boolean,
  primaryKey,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

// ─── Enums ─────────────────────────────────────────────

export const userRoleEnum = pgEnum("user_role", ["user", "admin"]);

export const posterStatusEnum = pgEnum("poster_status", [
  "pending",
  "live",
  "expired",
  "rejected",
]);

export const paymentStatusEnum = pgEnum("payment_status", [
  "pending",
  "paid",
  "failed",
  "refunded",
]);

export const eventTypeEnum = pgEnum("event_type", [
  "claimed",
  "dethroned",
  "topped_up",
  "expired",
  "rejected",
  "renewed",
]);

// ─── Profiles ──────────────────────────────────────────

export const profiles = pgTable("profiles", {
  id: uuid("id").primaryKey().defaultRandom(),
  authId: text("auth_id").unique().notNull(),
  email: text("email").notNull(),
  name: text("name"),
  avatarUrl: text("avatar_url"),
  role: userRoleEnum("role").default("user").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

// ─── Territories (Categories) ──────────────────────────

export const territories = pgTable("territories", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: varchar("slug", { length: 50 }).unique().notNull(),
  name: varchar("name", { length: 100 }).notNull(),
  icon: varchar("icon", { length: 10 }).notNull(), // emoji
  sortOrder: integer("sort_order").default(0).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

// ─── Posters ───────────────────────────────────────────

export const posters = pgTable(
  "posters",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ownerId: uuid("owner_id")
      .references(() => profiles.id, { onDelete: "cascade" })
      .notNull(),
    territoryId: uuid("territory_id")
      .references(() => territories.id, { onDelete: "restrict" })
      .notNull(),
    slug: varchar("slug", { length: 200 }).unique().notNull(),
    name: varchar("name", { length: 100 }).notNull(),
    tagline: varchar("tagline", { length: 200 }).notNull(),
    description: text("description"),
    url: text("url").notNull(),
    logoUrl: text("logo_url"),
    status: posterStatusEnum("status").default("pending").notNull(),
    currentBountyCents: integer("current_bounty_cents").default(0).notNull(),
    totalPaidCents: integer("total_paid_cents").default(0).notNull(),
    clickCount: integer("click_count").default(0).notNull(),
    isSheriffPick: boolean("is_sheriff_pick").default(false).notNull(),
    wasTopOne: boolean("was_top_one").default(false).notNull(),
    liveAt: timestamp("live_at", { withTimezone: true }),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    expiryReminderSentAt: timestamp("expiry_reminder_sent_at", {
      withTimezone: true,
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("idx_posters_territory_rank").on(
      table.territoryId,
      table.status,
      table.currentBountyCents,
    ),
    index("idx_posters_status").on(table.status),
    index("idx_posters_owner").on(table.ownerId),
    index("idx_posters_slug").on(table.slug),
    index("idx_posters_expires").on(table.expiresAt),
  ],
);

// ─── Bounty Payments ───────────────────────────────────

export const bountyPayments = pgTable(
  "bounty_payments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    posterId: uuid("poster_id")
      .references(() => posters.id, { onDelete: "cascade" })
      .notNull(),
    amountCents: integer("amount_cents").notNull(),
    currency: varchar("currency", { length: 3 }).default("USD").notNull(),
    provider: varchar("provider", { length: 50 }).default("youpi-pg").notNull(),
    providerPaymentId: text("provider_payment_id").unique(),
    providerOrderId: text("provider_order_id"),
    paymentType: varchar("payment_type", { length: 20 })
      .default("claim")
      .notNull(),
    targetRank: integer("target_rank"),
    expectedMinCents: integer("expected_min_cents"),
    status: paymentStatusEnum("status").default("pending").notNull(),
    metadata: jsonb("metadata"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("idx_payments_poster").on(table.posterId),
    index("idx_payments_provider_id").on(table.providerPaymentId),
  ],
);

// ─── Clicks ────────────────────────────────────────────

export const clicks = pgTable(
  "clicks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    posterId: uuid("poster_id")
      .references(() => posters.id, { onDelete: "cascade" })
      .notNull(),
    referrer: text("referrer"),
    country: varchar("country", { length: 2 }),
    ipHash: varchar("ip_hash", { length: 64 }), // SHA-256, no raw IPs
    userAgent: text("user_agent"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("idx_clicks_poster").on(table.posterId),
    index("idx_clicks_created").on(table.createdAt),
    index("idx_clicks_dedupe").on(table.posterId, table.ipHash),
  ],
);

// ─── Events (Activity Feed) ───────────────────────────

export const events = pgTable(
  "events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    type: eventTypeEnum("type").notNull(),
    posterId: uuid("poster_id").references(() => posters.id, {
      onDelete: "set null",
    }),
    territoryId: uuid("territory_id").references(() => territories.id, {
      onDelete: "set null",
    }),
    meta: jsonb("meta"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("idx_events_type").on(table.type),
    index("idx_events_created").on(table.createdAt),
    index("idx_events_poster").on(table.posterId),
  ],
);

// ─── Relations ─────────────────────────────────────────

export const profilesRelations = relations(profiles, ({ many }) => ({
  posters: many(posters),
}));

export const territoriesRelations = relations(territories, ({ many }) => ({
  posters: many(posters),
  events: many(events),
}));

export const postersRelations = relations(posters, ({ one, many }) => ({
  owner: one(profiles, {
    fields: [posters.ownerId],
    references: [profiles.id],
  }),
  territory: one(territories, {
    fields: [posters.territoryId],
    references: [territories.id],
  }),
  payments: many(bountyPayments),
  clicks: many(clicks),
  events: many(events),
}));

export const bountyPaymentsRelations = relations(
  bountyPayments,
  ({ one }) => ({
    poster: one(posters, {
      fields: [bountyPayments.posterId],
      references: [posters.id],
    }),
  }),
);

export const clicksRelations = relations(clicks, ({ one }) => ({
  poster: one(posters, {
    fields: [clicks.posterId],
    references: [posters.id],
  }),
}));

export const eventsRelations = relations(events, ({ one }) => ({
  poster: one(posters, {
    fields: [events.posterId],
    references: [posters.id],
  }),
  territory: one(territories, {
    fields: [events.territoryId],
    references: [territories.id],
  }),
}));

// ─── Presence & Daily Visitors ─────────────────────────

export const sitePresence = pgTable(
  "site_presence",
  {
    sessionId: text("session_id").primaryKey(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("idx_site_presence_last_seen").on(table.lastSeenAt)],
);

export const siteDailyVisitors = pgTable(
  "site_daily_visitors",
  {
    dayKey: varchar("day_key", { length: 10 }).notNull(),
    visitorId: text("visitor_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [primaryKey({ columns: [table.dayKey, table.visitorId] })],
);
