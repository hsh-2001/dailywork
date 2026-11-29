import type { MetadataRoute } from "next";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://dailywork-one.pages.dev";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/api/",
        "/dashboard",
        "/daily-tracking",
        "/notes",
        "/ot-record",
        "/projects",
        "/reports",
        "/settings",
      ],
    },
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
