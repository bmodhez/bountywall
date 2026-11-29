import type { InferSelectModel, InferInsertModel } from "drizzle-orm";
import type {
  profiles,
  territories,
  posters,
  bountyPayments,
  clicks,
  events,
} from "./schema";

// ─── Select types (reading from DB) ───────────────────

export type Profile = InferSelectModel<typeof profiles>;
export type Territory = InferSelectModel<typeof territories>;
export type Poster = InferSelectModel<typeof posters>;
export type BountyPayment = InferSelectModel<typeof bountyPayments>;
export type Click = InferSelectModel<typeof clicks>;
export type Event = InferSelectModel<typeof events>;

// ─── Insert types (writing to DB) ─────────────────────

export type NewProfile = InferInsertModel<typeof profiles>;
export type NewTerritory = InferInsertModel<typeof territories>;
export type NewPoster = InferInsertModel<typeof posters>;
export type NewBountyPayment = InferInsertModel<typeof bountyPayments>;
export type NewClick = InferInsertModel<typeof clicks>;
export type NewEvent = InferInsertModel<typeof events>;

// ─── App-level types ──────────────────────────────────

export type PosterWithTerritory = Poster & {
  territory: Territory;
};

export type PosterWithOwner = Poster & {
  owner: Profile;
};

export type PosterFull = Poster & {
  territory: Territory;
  owner: Profile;
};

export type RankedPoster = PosterWithTerritory & {
  rank: number;
};

export type EventWithPoster = Event & {
  poster: Poster | null;
  territory: Territory | null;
};

export type PosterStatus = "pending" | "live" | "expired" | "rejected";
export type PaymentStatus = "pending" | "paid" | "failed" | "refunded";
export type EventType =
  | "claimed"
  | "dethroned"
  | "topped_up"
  | "expired"
  | "rejected"
  | "renewed";
export type UserRole = "user" | "admin";
