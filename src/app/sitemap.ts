import { db, isDatabaseConfigured } from "@/lib/db";
import { posters, territories } from "@/db/schema";
import { eq } from "drizzle-orm";
import { TERRITORIES } from "@/lib/constants";
import { getAppUrl } from "@/lib/utils";
import type { MetadataRoute } from "next";

export const dynamic = "force-dynamic";

function buildTerritoryEntries(
  baseUrl: string,
  items: ReadonlyArray<{ slug: string }>,
): MetadataRoute.Sitemap {
  const now = new Date();
  return items.map((t) => ({
    url: `${baseUrl}/territory/${t.slug}`,
    lastModified: now,
    changeFrequency: "daily",
    priority: 0.8,
  }));
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = getAppUrl();
  const now = new Date();

  const staticPages: MetadataRoute.Sitemap = [
    "",
    "/territories",
    "/hall-of-fame",
    "/feed",
    "/rules",
    "/faq",
    "/about",
    "/stats",
    "/terms",
    "/privacy",
    "/post",
  ].map((path) => ({
    url: `${baseUrl}${path}`,
    lastModified: now,
    changeFrequency: "daily",
    priority: path === "" ? 1 : 0.6,
  }));

  if (!isDatabaseConfigured) {
    return [...staticPages, ...buildTerritoryEntries(baseUrl, TERRITORIES)];
  }

  try {
    const [allTerritories, livePosters] = await Promise.all([
      db.select({ slug: territories.slug }).from(territories),
      db
        .select({ slug: posters.slug, updatedAt: posters.updatedAt })
        .from(posters)
        .where(eq(posters.status, "live")),
    ]);

    const territoryPages = buildTerritoryEntries(baseUrl, allTerritories);

    const posterPages: MetadataRoute.Sitemap = livePosters.map((p) => ({
      url: `${baseUrl}/poster/${p.slug}`,
      lastModified: p.updatedAt ?? now,
      changeFrequency: "weekly",
      priority: 0.7,
    }));

    return [...staticPages, ...territoryPages, ...posterPages];
  } catch (err) {
    console.error("[sitemap] Failed to query dynamic entries, falling back to static routes:", err);
    return [...staticPages, ...buildTerritoryEntries(baseUrl, TERRITORIES)];
  }
}
