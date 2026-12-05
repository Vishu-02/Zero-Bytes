import type { MetadataRoute } from "next";

import { site } from "@/content/landing";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/console", "/console/"],
    },
    sitemap: new URL("/sitemap.xml", site.siteUrl).toString(),
    host: new URL(site.siteUrl).origin,
  };
}
