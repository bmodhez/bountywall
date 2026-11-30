import type { MetadataRoute } from "next";
import { getAppUrl } from "@/lib/utils";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: [
        "/",
        "/api/presence",
        "/api/stats",
        "/api/territories",
        "/api/fx",
        "/api/og/",
        "/api/badge/",
      ],
      disallow: ["/api/", "/admin/", "/dashboard/"],
    },
    sitemap: `${getAppUrl()}/sitemap.xml`,
  };
}
