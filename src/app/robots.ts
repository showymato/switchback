import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/account", "/partner/dashboard", "/partner/vehicles", "/partner/bookings", "/partner/earnings", "/partner/calendar", "/partner/locations", "/partner/reviews", "/partner/team", "/partner/verification", "/partner/notifications", "/partner/support", "/admin", "/api", "/checkout", "/login", "/signup", "/reset-password", "/verify-email", "/join"],
      },
    ],
    sitemap: `${base}/sitemap.xml`,
  };
}
