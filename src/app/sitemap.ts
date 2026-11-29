import { db, isDatabaseConfigured } from "@/lib/db";
import { posters, territories } from "@/db/schema";
import { eq } from "drizzle-orm";
import { TERRITORIES } from "@/lib/constants";
import { getAppUrl } from "@/lib/utils";
import type { MetadataRoute } from "next";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = getAppUrl();

  const staticPages = [
    "",
    "/territories",
    "/hall-of-fame",
    "/feed",
    "/rules",
    "/faq",
    "/about",
    "/terms",
    "/privacy",
    "/post",
  ].map((path) => ({
    url: `${baseUrl}${path}`,
    lastModified: new Date(),
    changeFrequency: "daily" as const,
    priority: path === "" ? 1 : 0.6,
  }));

  if (!isDatabaseConfigured) {
    const territoryPages = TERRITORIES.map((t) => ({
      url: `${baseUrl}/territory/${t.slug}`,
      lastModified: new Date(),
      changeFrequency: "daily" as const,
      priority: 0.8,
    }));
    return [...staticPages, ...territoryPages];
  }

  const allTerritories = await db.select().from(territories);
  const territoryPages = allTerritories.map((t) => ({
    url: `${baseUrl}/territory/${t.slug}`,
    lastModified: new Date(),
    changeFrequency: "daily" as const,
    priority: 0.8,
  }));

  const livePosters = await db
    .select({ slug: posters.slug, updatedAt: posters.updatedAt })
    .from(posters)
    .where(eq(posters.status, "live"));

  const posterPages = livePosters.map((p) => ({
    url: `${baseUrl}/poster/${p.slug}`,
    lastModified: p.updatedAt ?? new Date(),
    changeFrequency: "weekly" as const,
    priority: 0.7,
  }));

  return [...staticPages, ...territoryPages, ...posterPages];
}
