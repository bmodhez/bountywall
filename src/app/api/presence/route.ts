import { NextRequest, NextResponse } from "next/server";
import { redis } from "@/lib/rate-limit";

// Active browser sessions keyed by ephemeral client sessionId -> lastSeenMs
const activeSessions = new Map<string, number>();
const TTL_MS = 65_000;

// UTC calendar-day deduplicated visitors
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
      // Fall back to process memory on transient Redis error
    }
  }

  const online = Math.max(1, activeSessions.size);
  const visitorsToday = Math.max(online, dailyVisitors.size);
  return { online, visitorsToday };
}

export async function GET() {
  const counts = await getCounts();
  return NextResponse.json(counts);
}

export async function POST(request: NextRequest) {
  try {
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
