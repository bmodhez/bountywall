import { db, isDatabaseConfigured, isTestMode } from "@/lib/db";
import { posters, territories, events, clicks, siteDailyVisitors } from "@/db/schema";
import {
  eq,
  desc,
  and,
  sql,
  count,
  sum,
  gt,
  gte,
  lt,
  or,
  ilike,
  inArray,
} from "drizzle-orm";
import type {
  Poster,
  Territory,
  PosterWithTerritory,
  EventWithPoster,
} from "@/db/types";
import { TERRITORIES } from "@/lib/constants";
import { normalizeComparableUrl } from "@/lib/validations";
import {
  readTestStore,
  testGetMostWanted,
  testGetTerritoryPosters,
  testGetEvents,
} from "@/lib/test-store";

// ─── Short-lived Wall Query Cache (DB mode) ───────────

const CACHE_TTL_MS = 15_000;
const wallQueryCache = new Map<string, { value: unknown; expiresAt: number }>();

async function cachedQuery<T>(key: string, loader: () => Promise<T>): Promise<T> {
  if (isTestMode()) return loader();
  const now = Date.now();
  const hit = wallQueryCache.get(key);
  if (hit && hit.expiresAt > now) {
    return hit.value as T;
  }
  const value = await loader();
  wallQueryCache.set(key, { value, expiresAt: now + CACHE_TTL_MS });
  return value;
}

export function invalidateWallCache(): void {
  wallQueryCache.clear();
}

// ─── Posters ──────────────────────────────────────────

/** Get live posters ranked by bounty (global Most Wanted) */
export async function getMostWantedPosters(
  limit = 20,
  offset = 0,
): Promise<PosterWithTerritory[]> {
  if (isTestMode()) return testGetMostWanted(limit, offset);
  if (!isDatabaseConfigured) return [];

  return cachedQuery(`most-wanted:${limit}:${offset}`, async () => {
    const results = await db
      .select()
      .from(posters)
      .innerJoin(territories, eq(posters.territoryId, territories.id))
      .where(eq(posters.status, "live"))
      .orderBy(desc(posters.currentBountyCents), posters.liveAt)
      .limit(limit)
      .offset(offset);

    return results.map((r) => ({
      ...r.posters,
      territory: r.territories,
    }));
  });
}

/** Get live posters for a specific territory */
export async function getTerritoryPosters(
  territorySlug: string,
  limit = 20,
  offset = 0,
): Promise<PosterWithTerritory[]> {
  if (isTestMode()) return testGetTerritoryPosters(territorySlug, limit, offset).posters;
  if (!isDatabaseConfigured) return [];

  const results = await db
    .select()
    .from(posters)
    .innerJoin(territories, eq(posters.territoryId, territories.id))
    .where(
      and(
        eq(territories.slug, territorySlug),
        eq(posters.status, "live"),
      ),
    )
    .orderBy(desc(posters.currentBountyCents), posters.liveAt)
    .limit(limit)
    .offset(offset);

  return results.map((r) => ({
    ...r.posters,
    territory: r.territories,
  }));
}

/** Get paginated territory posters plus total count */
export async function getTerritoryPostersPaginated(
  territorySlug: string,
  page = 1,
  pageSize = 12,
): Promise<{ posters: PosterWithTerritory[]; total: number; totalPages: number }> {
  const safePage = Math.max(1, page);
  const offset = (safePage - 1) * pageSize;

  if (isTestMode()) {
    const res = testGetTerritoryPosters(territorySlug, pageSize, offset);
    return {
      posters: res.posters,
      total: res.total,
      totalPages: Math.max(1, Math.ceil(res.total / pageSize)),
    };
  }
  if (!isDatabaseConfigured) {
    return { posters: [], total: 0, totalPages: 1 };
  }

  const [countResult] = await db
    .select({ total: count() })
    .from(posters)
    .innerJoin(territories, eq(posters.territoryId, territories.id))
    .where(
      and(
        eq(territories.slug, territorySlug),
        eq(posters.status, "live"),
      ),
    );

  const total = countResult?.total ?? 0;
  const items = await getTerritoryPosters(territorySlug, pageSize, offset);

  return {
    posters: items,
    total,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

/** Get a single poster by slug */
export async function getPosterBySlug(
  slug: string,
): Promise<PosterWithTerritory | null> {
  if (isTestMode()) {
    const store = readTestStore();
    const poster = store.posters.find((p) => p.slug === slug);
    if (!poster) return null;
    const territory = store.territories.find((t) => t.id === poster.territoryId)!;
    return { ...poster, territory };
  }
  if (!isDatabaseConfigured) return null;

  const results = await db
    .select()
    .from(posters)
    .innerJoin(territories, eq(posters.territoryId, territories.id))
    .where(eq(posters.slug, slug))
    .limit(1);

  if (results.length === 0) return null;

  return {
    ...results[0].posters,
    territory: results[0].territories,
  };
}

/** Get the current #1 poster in a territory */
export async function getTopPosterInTerritory(
  territoryId: string,
): Promise<Poster | null> {
  if (isTestMode()) {
    const store = readTestStore();
    const matching = store.posters
      .filter(
        (p) =>
          p.territoryId === territoryId &&
          p.status === "live",
      )
      .sort((a, b) => b.currentBountyCents - a.currentBountyCents);
    return matching[0] ?? null;
  }
  if (!isDatabaseConfigured) return null;

  const results = await db
    .select()
    .from(posters)
    .where(
      and(
        eq(posters.territoryId, territoryId),
        eq(posters.status, "live"),
      ),
    )
    .orderBy(desc(posters.currentBountyCents), posters.liveAt)
    .limit(1);

  return results[0] ?? null;
}

/** Typed predicate for live posters ranked strictly ahead of the given poster */
function aheadOfPosterFilter(poster: Poster) {
  if (!poster.liveAt) {
    return gt(posters.currentBountyCents, poster.currentBountyCents);
  }
  return or(
    gt(posters.currentBountyCents, poster.currentBountyCents),
    and(
      eq(posters.currentBountyCents, poster.currentBountyCents),
      lt(posters.liveAt, poster.liveAt),
    ),
  );
}

/** Get poster rank in its territory */
export async function getPosterRank(poster: Poster): Promise<number> {
  if (isTestMode()) {
    const store = readTestStore();
    const ranked = store.posters
      .filter(
        (p) =>
          p.territoryId === poster.territoryId &&
          p.status === "live",
      )
      .sort((a, b) => {
        if (b.currentBountyCents !== a.currentBountyCents) {
          return b.currentBountyCents - a.currentBountyCents;
        }
        return (a.liveAt?.getTime() ?? 0) - (b.liveAt?.getTime() ?? 0);
      });
    const idx = ranked.findIndex((p) => p.id === poster.id);
    return idx >= 0 ? idx + 1 : ranked.length + 1;
  }
  if (!isDatabaseConfigured) return 1;

  const result = await db
    .select({ count: count() })
    .from(posters)
    .where(
      and(
        eq(posters.territoryId, poster.territoryId),
        eq(posters.status, "live"),
        aheadOfPosterFilter(poster),
      ),
    );

  return (result[0]?.count ?? 0) + 1;
}

export interface PosterDetailMetrics {
  territoryRank: number;
  territoryTotal: number;
  globalRank: number;
  globalTotal: number;
  territoryTopBountyCents: number;
  alsoInTerritory: Array<{ rank: number; poster: Poster }>;
}

/** Get full territory rank, overall rank, and peer listings for a poster detail page */
export async function getPosterDetailData(
  poster: Poster,
): Promise<PosterDetailMetrics> {
  const sortLive = (a: Poster, b: Poster) => {
    if (b.currentBountyCents !== a.currentBountyCents) {
      return b.currentBountyCents - a.currentBountyCents;
    }
    return (a.liveAt?.getTime() ?? 0) - (b.liveAt?.getTime() ?? 0);
  };

  if (isTestMode()) {
    const live = readTestStore()
      .posters.filter((p) => p.status === "live")
      .sort(sortLive);
    const inTerritory = live.filter((p) => p.territoryId === poster.territoryId);
    const tIdx = inTerritory.findIndex((p) => p.id === poster.id);
    const gIdx = live.findIndex((p) => p.id === poster.id);

    const peers: Array<{ rank: number; poster: Poster }> = [];
    inTerritory.forEach((p, idx) => {
      if (p.id !== poster.id && peers.length < 4) {
        peers.push({ rank: idx + 1, poster: p });
      }
    });

    return {
      territoryRank: tIdx >= 0 ? tIdx + 1 : inTerritory.length + 1,
      territoryTotal: Math.max(inTerritory.length, 1),
      globalRank: gIdx >= 0 ? gIdx + 1 : live.length + 1,
      globalTotal: Math.max(live.length, 1),
      territoryTopBountyCents: inTerritory[0]?.currentBountyCents ?? poster.currentBountyCents,
      alsoInTerritory: peers,
    };
  }

  if (!isDatabaseConfigured) {
    return {
      territoryRank: 1,
      territoryTotal: 1,
      globalRank: 1,
      globalTotal: 1,
      territoryTopBountyCents: poster.currentBountyCents,
      alsoInTerritory: [],
    };
  }

  const [inTerritory, [globalCountRes], [globalAheadRes]] = await Promise.all([
    db
      .select()
      .from(posters)
      .where(and(eq(posters.territoryId, poster.territoryId), eq(posters.status, "live")))
      .orderBy(desc(posters.currentBountyCents), posters.liveAt),
    db
      .select({ total: count() })
      .from(posters)
      .where(eq(posters.status, "live")),
    db
      .select({ ahead: count() })
      .from(posters)
      .where(
        and(
          eq(posters.status, "live"),
          aheadOfPosterFilter(poster),
        ),
      ),
  ]);

  const tIdx = inTerritory.findIndex((p) => p.id === poster.id);
  const peers: Array<{ rank: number; poster: Poster }> = [];
  inTerritory.forEach((p, idx) => {
    if (p.id !== poster.id && peers.length < 4) {
      peers.push({ rank: idx + 1, poster: p });
    }
  });

  return {
    territoryRank: tIdx >= 0 ? tIdx + 1 : inTerritory.length + 1,
    territoryTotal: Math.max(inTerritory.length, 1),
    globalRank: Number(globalAheadRes?.ahead ?? 0) + 1,
    globalTotal: Math.max(Number(globalCountRes?.total ?? 0), 1),
    territoryTopBountyCents: inTerritory[0]?.currentBountyCents ?? poster.currentBountyCents,
    alsoInTerritory: peers,
  };
}

// ─── Territories ──────────────────────────────────────

/** Get all territories sorted by order */
export async function getAllTerritories(): Promise<Territory[]> {
  if (isTestMode()) return readTestStore().territories;
  if (!isDatabaseConfigured) {
    return TERRITORIES.map((t, i) => ({
      id: t.slug,
      slug: t.slug,
      name: t.name,
      icon: t.icon,
      sortOrder: i + 1,
      createdAt: new Date(),
    }));
  }

  return cachedQuery("territories:all", () =>
    db.select().from(territories).orderBy(territories.sortOrder),
  );
}

/** Get a territory by slug */
export async function getTerritoryBySlug(
  slug: string,
): Promise<Territory | null> {
  if (isTestMode()) {
    return readTestStore().territories.find((t) => t.slug === slug) ?? null;
  }
  if (!isDatabaseConfigured) {
    const found = TERRITORIES.find((t) => t.slug === slug);
    return found
      ? {
          id: found.slug,
          slug: found.slug,
          name: found.name,
          icon: found.icon,
          sortOrder: 1,
          createdAt: new Date(),
        }
      : null;
  }

  const results = await db
    .select()
    .from(territories)
    .where(eq(territories.slug, slug))
    .limit(1);

  return results[0] ?? null;
}

/** Get top bounty cents per territory slug for client quick-fill */
export async function getTopBountyByTerritorySlug(): Promise<Record<string, number>> {
  if (isTestMode()) {
    const store = readTestStore();
    const map: Record<string, number> = {};
    for (const t of store.territories) {
      const top = store.posters
        .filter(
          (p) =>
            p.territoryId === t.id &&
            p.status === "live",
        )
        .sort((a, b) => b.currentBountyCents - a.currentBountyCents)[0];
      if (top) map[t.slug] = top.currentBountyCents;
    }
    return map;
  }
  if (!isDatabaseConfigured) return {};

  const rows = await db
    .select({
      slug: territories.slug,
      maxBounty: sql<number>`MAX(${posters.currentBountyCents})`,
    })
    .from(posters)
    .innerJoin(territories, eq(posters.territoryId, territories.id))
    .where(eq(posters.status, "live"))
    .groupBy(territories.slug);

  const map: Record<string, number> = {};
  for (const row of rows) {
    if (row.maxBounty) map[row.slug] = Number(row.maxBounty);
  }
  return map;
}

/** Get descending live bounty amounts (in cents) grouped by territory slug */
export async function getLiveBountiesByTerritorySlug(): Promise<
  Record<string, number[]>
> {
  if (isTestMode()) {
    const store = readTestStore();
    const tIdToSlug = new Map(store.territories.map((t) => [t.id, t.slug]));
    const grouped: Record<string, number[]> = {};
    for (const t of store.territories) grouped[t.slug] = [];

    for (const p of store.posters) {
      if (p.status !== "live") continue;
      const slug = tIdToSlug.get(p.territoryId);
      if (slug) grouped[slug].push(p.currentBountyCents);
    }
    for (const slug of Object.keys(grouped)) {
      grouped[slug].sort((a, b) => b - a);
    }
    return grouped;
  }

  if (!isDatabaseConfigured) return {};

  return cachedQuery("live-bounties-by-slug", async () => {
    const rows = await db
      .select({
        slug: territories.slug,
        bounty: posters.currentBountyCents,
      })
      .from(posters)
      .innerJoin(territories, eq(posters.territoryId, territories.id))
      .where(eq(posters.status, "live"))
      .orderBy(desc(posters.currentBountyCents));

    const grouped: Record<string, number[]> = {};
    for (const row of rows) {
      grouped[row.slug] ??= [];
      grouped[row.slug].push(row.bounty);
    }
    return grouped;
  });
}

export interface TerritoryOverview {
  territory: Territory;
  activeCount: number;
  totalBountyCents: number;
  topPosters: Poster[];
}

/** Get all territories with live poster counts and top 3 posters each */
export async function getTerritoriesOverview(): Promise<TerritoryOverview[]> {
  if (isTestMode()) {
    const store = readTestStore();
    const now = new Date();
    return store.territories.map((t) => {
      const live = store.posters
        .filter(
          (p) =>
            p.territoryId === t.id &&
            p.status === "live" &&
            (!p.expiresAt || p.expiresAt > now),
        )
        .sort((a, b) => {
          if (b.currentBountyCents !== a.currentBountyCents) {
            return b.currentBountyCents - a.currentBountyCents;
          }
          return (a.liveAt?.getTime() ?? 0) - (b.liveAt?.getTime() ?? 0);
        });
      return {
        territory: t,
        activeCount: live.length,
        totalBountyCents: live.reduce((acc, p) => acc + p.currentBountyCents, 0),
        topPosters: live.slice(0, 3),
      };
    });
  }

  const allTerritories = await getAllTerritories();
  if (!isDatabaseConfigured) {
    return allTerritories.map((territory) => ({
      territory,
      activeCount: 0,
      totalBountyCents: 0,
      topPosters: [],
    }));
  }

  const livePosters = await db
    .select()
    .from(posters)
    .where(eq(posters.status, "live"))
    .orderBy(desc(posters.currentBountyCents), posters.liveAt);

  const grouped = new Map<string, Poster[]>();
  for (const p of livePosters) {
    const list = grouped.get(p.territoryId) ?? [];
    list.push(p);
    grouped.set(p.territoryId, list);
  }

  return allTerritories.map((territory) => {
    const list = grouped.get(territory.id) ?? [];
    return {
      territory,
      activeCount: list.length,
      totalBountyCents: list.reduce((acc, p) => acc + p.currentBountyCents, 0),
      topPosters: list.slice(0, 3),
    };
  });
}

// ─── Events ───────────────────────────────────────────

/** Get recent events for the live feed */
export async function getRecentEvents(
  limit = 20,
): Promise<EventWithPoster[]> {
  if (isTestMode()) return testGetEvents(limit);
  if (!isDatabaseConfigured) return [];

  return cachedQuery(`recent-events:${limit}`, async () => {
    const results = await db
      .select()
      .from(events)
      .leftJoin(posters, eq(events.posterId, posters.id))
      .leftJoin(territories, eq(events.territoryId, territories.id))
      .orderBy(desc(events.createdAt))
      .limit(limit);

    return results.map((r) => ({
      ...r.events,
      poster: r.posters ?? null,
      territory: r.territories ?? null,
    }));
  });
}

// ─── Stats ────────────────────────────────────────────

/** Get global stats */
export async function getGlobalStats(): Promise<{
  totalPosters: number;
  totalBountyCents: number;
  totalClicks: number;
  totalVisitors: number;
}> {
  if (isTestMode()) {
    const live = readTestStore().posters.filter((p) => p.status === "live");
    const clicksSum = live.reduce((acc, p) => acc + p.clickCount, 0);
    return {
      totalPosters: live.length,
      totalBountyCents: live.reduce((acc, p) => acc + p.currentBountyCents, 0),
      totalClicks: clicksSum,
      totalVisitors: Math.max(1, clicksSum),
    };
  }
  if (!isDatabaseConfigured) {
    return { totalPosters: 0, totalBountyCents: 0, totalClicks: 0, totalVisitors: 0 };
  }

  return cachedQuery("global-stats", async () => {
    const [[posterStats], [visitorStats]] = await Promise.all([
      db
        .select({
          count: count(),
          totalBounty: sum(posters.currentBountyCents),
          totalClicks: sum(posters.clickCount),
        })
        .from(posters)
        .where(eq(posters.status, "live")),
      db
        .select({
          totalVisitors: sql<number>`COUNT(DISTINCT ${siteDailyVisitors.visitorId})::int`,
        })
        .from(siteDailyVisitors),
    ]);

    return {
      totalPosters: posterStats?.count ?? 0,
      totalBountyCents: Number(posterStats?.totalBounty ?? 0),
      totalClicks: Number(posterStats?.totalClicks ?? 0),
      totalVisitors: Number(visitorStats?.totalVisitors ?? 0),
    };
  });
}

export interface LivePosterMatch {
  id: string;
  slug: string;
  name: string;
  url: string;
  territoryId: string;
  territorySlug: string;
  territoryName: string;
  currentBountyCents: number;
}

/** Find an existing live listing matching a normalized product URL or @handle */
export async function findLivePosterByUrl(
  rawUrl: string,
): Promise<LivePosterMatch | null> {
  const targetUrl = normalizeComparableUrl(rawUrl);
  if (!targetUrl) return null;

  if (isTestMode()) {
    const store = readTestStore();
    const tMap = new Map(store.territories.map((t) => [t.id, t]));
    const found = store.posters.find(
      (p) => p.status === "live" && normalizeComparableUrl(p.url) === targetUrl,
    );
    if (!found) return null;
    const terr = tMap.get(found.territoryId);
    return {
      id: found.id,
      slug: found.slug,
      name: found.name,
      url: found.url,
      territoryId: found.territoryId,
      territorySlug: terr?.slug ?? "other",
      territoryName: terr?.name ?? "Other",
      currentBountyCents: found.currentBountyCents,
    };
  }

  if (!isDatabaseConfigured) return null;

  let hostFilter = "";
  try {
    hostFilter = new URL(targetUrl).hostname;
  } catch {
    hostFilter = targetUrl;
  }

  const rows = await db
    .select({
      poster: posters,
      territory: territories,
    })
    .from(posters)
    .innerJoin(territories, eq(posters.territoryId, territories.id))
    .where(and(eq(posters.status, "live"), ilike(posters.url, `%${hostFilter}%`)));

  const matched = rows.find(
    (r) => normalizeComparableUrl(r.poster.url) === targetUrl,
  );
  if (!matched) return null;

  return {
    id: matched.poster.id,
    slug: matched.poster.slug,
    name: matched.poster.name,
    url: matched.poster.url,
    territoryId: matched.poster.territoryId,
    territorySlug: matched.territory.slug,
    territoryName: matched.territory.name,
    currentBountyCents: matched.poster.currentBountyCents,
  };
}

/** Get top poster bounty across all territories */
export async function getGlobalTopBounty(): Promise<number> {
  if (isTestMode()) {
    const live = testGetMostWanted(1, 0);
    return live[0]?.currentBountyCents ?? 0;
  }
  if (!isDatabaseConfigured) return 0;

  const result = await db
    .select({ maxBounty: sql<number>`MAX(${posters.currentBountyCents})` })
    .from(posters)
    .where(eq(posters.status, "live"));

  return Number(result[0]?.maxBounty ?? 0);
}

// ─── Dashboard ────────────────────────────────────────

/** Get posters owned by a user */
export async function getUserPosters(
  ownerId: string,
): Promise<PosterWithTerritory[]> {
  if (isTestMode()) {
    const store = readTestStore();
    const tMap = new Map(store.territories.map((t) => [t.id, t]));
    return store.posters
      .filter((p) => p.ownerId === ownerId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .map((p) => ({ ...p, territory: tMap.get(p.territoryId)! }));
  }
  if (!isDatabaseConfigured) return [];

  const results = await db
    .select()
    .from(posters)
    .innerJoin(territories, eq(posters.territoryId, territories.id))
    .where(eq(posters.ownerId, ownerId))
    .orderBy(desc(posters.createdAt));

  return results.map((r) => ({
    ...r.posters,
    territory: r.territories,
  }));
}

/** Get daily clicks over last 7 days for a poster */
export async function getPosterClicksOverTime(
  posterId: string,
  days = 7,
): Promise<Array<{ date: string; count: number }>> {
  const today = new Date();
  const buckets = new Map<string, number>();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today.getTime() - i * 86400_000);
    buckets.set(d.toISOString().slice(0, 10), 0);
  }

  if (isTestMode()) {
    const store = readTestStore();
    for (const c of store.clicks) {
      if (c.posterId === posterId) {
        const key = c.createdAt.slice(0, 10);
        if (buckets.has(key)) buckets.set(key, (buckets.get(key) ?? 0) + 1);
      }
    }
    return Array.from(buckets.entries()).map(([date, count]) => ({ date, count }));
  }
  if (!isDatabaseConfigured) {
    return Array.from(buckets.entries()).map(([date, count]) => ({ date, count }));
  }

  const startDate = new Date(today.getTime() - (days - 1) * 86400_000);
  const rows = await db
    .select({
      day: sql<string>`TO_CHAR(${clicks.createdAt}, 'YYYY-MM-DD')`,
      count: count(),
    })
    .from(clicks)
    .where(and(eq(clicks.posterId, posterId), gte(clicks.createdAt, startDate)))
    .groupBy(sql`TO_CHAR(${clicks.createdAt}, 'YYYY-MM-DD')`);

  for (const r of rows) {
    if (buckets.has(r.day)) buckets.set(r.day, Number(r.count));
  }

  return Array.from(buckets.entries()).map(([date, count]) => ({ date, count }));
}

// ─── Hall of Fame ─────────────────────────────────────

/** Get posters that reached #1 on the wall */
export async function getHallOfFame(
  limit = 50,
): Promise<PosterWithTerritory[]> {
  if (isTestMode()) {
    const store = readTestStore();
    const tMap = new Map(store.territories.map((t) => [t.id, t]));
    return store.posters
      .filter(
        (p) =>
          p.wasTopOne && (p.status === "live" || p.status === "expired"),
      )
      .sort((a, b) => b.totalPaidCents - a.totalPaidCents)
      .slice(0, limit)
      .map((p) => ({ ...p, territory: tMap.get(p.territoryId)! }));
  }
  if (!isDatabaseConfigured) return [];

  const results = await db
    .select()
    .from(posters)
    .innerJoin(territories, eq(posters.territoryId, territories.id))
    .where(
      and(
        eq(posters.wasTopOne, true),
        inArray(posters.status, ["live", "expired"]),
      ),
    )
    .orderBy(desc(posters.totalPaidCents))
    .limit(limit);

  return results.map((r) => ({
    ...r.posters,
    territory: r.territories,
  }));
}

// ─── Search ───────────────────────────────────────────

export interface SearchWallResults {
  territories: Array<{ slug: string; name: string; icon: string }>;
  posters: Array<{
    id: string;
    slug: string;
    name: string;
    tagline: string;
    logoUrl: string | null;
    currentBountyCents: number;
    territory: { slug: string; name: string; icon: string };
  }>;
}

/** Search matching territories and live posters */
export async function searchWall(rawQuery: string): Promise<SearchWallResults> {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return { territories: [], posters: [] };

  const matchedTerritories = TERRITORIES.filter(
    (t) =>
      t.name.toLowerCase().includes(q) ||
      t.slug.toLowerCase().includes(q.replace(/\s+/g, "-")),
  )
    .slice(0, 6)
    .map((t) => ({ slug: t.slug, name: t.name, icon: t.icon }));

  if (isTestMode()) {
    const store = readTestStore();
    const tMap = new Map(store.territories.map((t) => [t.id, t]));
    const matchedPosters = store.posters
      .filter((p) => {
        if (p.status !== "live") return false;
        const terr = tMap.get(p.territoryId);
        return (
          p.name.toLowerCase().includes(q) ||
          p.tagline.toLowerCase().includes(q) ||
          p.url.toLowerCase().includes(q) ||
          (terr?.name.toLowerCase().includes(q) ?? false)
        );
      })
      .sort((a, b) => b.currentBountyCents - a.currentBountyCents)
      .slice(0, 6)
      .map((p) => {
        const terr = tMap.get(p.territoryId)!;
        return {
          id: p.id,
          slug: p.slug,
          name: p.name,
          tagline: p.tagline,
          logoUrl: p.logoUrl,
          currentBountyCents: p.currentBountyCents,
          territory: { slug: terr.slug, name: terr.name, icon: terr.icon },
        };
      });

    return { territories: matchedTerritories, posters: matchedPosters };
  }

  if (!isDatabaseConfigured) {
    return { territories: matchedTerritories, posters: [] };
  }

  const pattern = `%${rawQuery.trim()}%`;
  const rows = await db
    .select()
    .from(posters)
    .innerJoin(territories, eq(posters.territoryId, territories.id))
    .where(
      and(
        eq(posters.status, "live"),
        or(
          ilike(posters.name, pattern),
          ilike(posters.tagline, pattern),
          ilike(posters.url, pattern),
          ilike(territories.name, pattern),
        ),
      ),
    )
    .orderBy(desc(posters.currentBountyCents), posters.liveAt)
    .limit(6);

  return {
    territories: matchedTerritories,
    posters: rows.map((r) => ({
      id: r.posters.id,
      slug: r.posters.slug,
      name: r.posters.name,
      tagline: r.posters.tagline,
      logoUrl: r.posters.logoUrl,
      currentBountyCents: r.posters.currentBountyCents,
      territory: {
        slug: r.territories.slug,
        name: r.territories.name,
        icon: r.territories.icon,
      },
    })),
  };
}
