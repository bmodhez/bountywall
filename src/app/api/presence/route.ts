import { NextRequest, NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db, isDatabaseConfigured, isTestMode } from "@/lib/db";
import { redis } from "@/lib/rate-limit";

// Ephemeral fallback store when neither Redis nor Postgres is active
const activeSessions = new Map<string, number>();
const TTL_MS = 65_000;

let currentDayKey = new Date().toISOString().slice(0, 10);
const dailyVisitors = new Set<string>();

function syncDayWindow(nowMs: number): string {
  const dayKey = new Date(nowMs).toISOString().slice(0, 10);
  if (dayKey !== currentDayKey) {
    currentDayKey = dayKey;
    dailyVisitors.clear();
  }
  return dayKey;
}

function pruneExpired(nowMs: number) {
  for (const [id, lastSeen] of activeSessions.entries()) {
    if (nowMs - lastSeen > TTL_MS) {
      activeSessions.delete(id);
    }
  }
}

async function getPostgresCounts(
  dayKey: string,
  cleanSession?: string,
  cleanVisitor?: string,
): Promise<{ online: number; visitorsToday: number }> {
  if (cleanSession && cleanVisitor) {
    await db.execute(sql`
      WITH upsert_session AS (
        INSERT INTO site_presence (session_id, last_seen_at)
        VALUES (${cleanSession}, NOW())
        ON CONFLICT (session_id) DO UPDATE SET last_seen_at = EXCLUDED.last_seen_at
      )
      INSERT INTO site_daily_visitors (day_key, visitor_id)
      VALUES (${dayKey}, ${cleanVisitor})
      ON CONFLICT (day_key, visitor_id) DO NOTHING
    `);

    if (Math.random() < 0.03) {
      void db
        .execute(
          sql`DELETE FROM site_presence WHERE last_seen_at < NOW() - INTERVAL '5 minutes'`,
        )
        .catch(() => {});
    }
  }

  const rows = (await db.execute(sql`
    SELECT
      (SELECT COUNT(*)::int FROM site_presence WHERE last_seen_at > NOW() - INTERVAL '65 seconds') AS online,
      (SELECT COUNT(*)::int FROM site_daily_visitors WHERE day_key = ${dayKey}) AS visitors_today
  `)) as Array<{ online?: number; visitors_today?: number }>;

  const row = rows[0];
  const online = Math.max(1, Number(row?.online ?? 1));
  const visitorsToday = Math.max(online, Number(row?.visitors_today ?? 1));
  return { online, visitorsToday };
}

async function getCounts(
  sessionId?: string,
  visitorId?: string,
): Promise<{ online: number; visitorsToday: number }> {
  const nowMs = Date.now();
  const dayKey = syncDayWindow(nowMs);
  pruneExpired(nowMs);

  const cleanSession = sessionId?.trim().slice(0, 64);
  const cleanVisitor = visitorId?.trim().slice(0, 64) || cleanSession;

  if (cleanSession) {
    activeSessions.set(cleanSession, nowMs);
  }
  if (cleanVisitor) {
    dailyVisitors.add(cleanVisitor);
  }

  if (redis) {
    try {
      const onlineKey = "bw:presence:online";
      const visitorsKey = `bw:presence:visitors:${dayKey}`;
      const cutoff = nowMs - TTL_MS;

      const ops = redis.pipeline();
      ops.zremrangebyscore(onlineKey, 0, cutoff);
      if (cleanSession) {
        ops.zadd(onlineKey, { score: nowMs, member: cleanSession });
      }
      ops.zcard(onlineKey);
      if (cleanVisitor) {
        ops.sadd(visitorsKey, cleanVisitor);
        ops.expire(visitorsKey, 172_800);
      }
      ops.scard(visitorsKey);

      const results = await ops.exec();
      const onlineRaw = results[cleanSession ? 2 : 1];
      const visitorsRaw = results[results.length - 1];
      const online = Math.max(1, Number(onlineRaw) || 1);
      const visitorsToday = Math.max(online, Number(visitorsRaw) || 1);
      return { online, visitorsToday };
    } catch {
      // Fall through to Postgres/memory on transient Redis error
    }
  }

  if (!isTestMode() && isDatabaseConfigured) {
    try {
      return await getPostgresCounts(dayKey, cleanSession, cleanVisitor);
    } catch {
      // Fall back to process memory on transient DB error
    }
  }

  const online = Math.max(1, activeSessions.size);
  const visitorsToday = Math.max(online, dailyVisitors.size);
  return { online, visitorsToday };
}

const BOT_USER_AGENT_RE =
  /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|gtmetrix|pingdom|uptime|curl|wget|python|node|go-http-client|postman|insomnia/i;

function isAutomatedClient(request: NextRequest): boolean {
  const ua = request.headers.get("user-agent") ?? "";
  return !ua || BOT_USER_AGENT_RE.test(ua);
}

export async function GET() {
  const counts = await getCounts();
  return NextResponse.json(counts);
}

export async function POST(request: NextRequest) {
  try {
    if (isAutomatedClient(request)) {
      const counts = await getCounts();
      return NextResponse.json(counts);
    }

    const body = (await request.json().catch(() => ({}))) as {
      sessionId?: string;
      visitorId?: string;
    };
    const counts = await getCounts(
      typeof body.sessionId === "string" ? body.sessionId : undefined,
      typeof body.visitorId === "string" ? body.visitorId : undefined,
    );
    return NextResponse.json(counts);
  } catch {
    return NextResponse.json({ online: 1, visitorsToday: 1 });
  }
}
