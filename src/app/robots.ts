import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://mawid.com";
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/login", "/booking/lookup"],
        disallow: ["/admin", "/dashboard", "/api/", "/booking/"],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
