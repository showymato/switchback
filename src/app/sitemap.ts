import type { MetadataRoute } from "next";
import { POLICIES } from "@/content/legal";
import { LOCATION_PAGES, townSlug } from "@/lib/location-pages";
import { searchVehicles } from "@/server/queries/vehicles";
import { FIELD_GUIDE } from "@/content/field-guide";

// Rebuilt hourly so newly published vehicles appear without a deploy.
export const revalidate = 3600;

const STATIC_ROUTES = [
  "",
  "/vehicles",
  "/motorcycles",
  "/scooters",
  "/cars",
  "/suvs",
  "/radar",
  "/field-guide",
  "/how-it-works",
  "/about",
  "/contact",
  "/help",
  "/how-reviews-work",
  "/legal",
  "/partner",
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

  const staticEntries: MetadataRoute.Sitemap = [...STATIC_ROUTES, ...POLICIES.map((p) => `/${p.slug}`)].map((path) => ({
    url: `${base}${path}`,
    changeFrequency: path === "" ? "daily" : "weekly",
    priority: path === "" ? 1 : 0.6,
  }));

  // Demo listings are for development and never belong in a search index.
  const listed = (await searchVehicles({})).filter((v) => !v.isDemo);
  const locationPaths = new Set(
    listed.flatMap((v) =>
      Object.entries(LOCATION_PAGES)
        .filter(([, p]) => v.pickupTown && p.category === v.vehicle.category && (!p.make || p.make.toLowerCase() === v.vehicle.make.toLowerCase()) && (!p.model || v.vehicle.model.toLowerCase().includes(p.model.toLowerCase())))
        .map(([slug]) => `/${slug}/${townSlug(v.pickupTown!)}`)
    )
  );
  const locationEntries: MetadataRoute.Sitemap = [...locationPaths].map((path) => ({ url: `${base}${path}`, changeFrequency: "daily", priority: 0.8 }));

  const vehicleEntries: MetadataRoute.Sitemap = listed.map(({ vehicle: v }) => ({
    url: `${base}/vehicles/${v.slug}`,
    lastModified: v.updatedAt,
    changeFrequency: "weekly",
    priority: 0.7,
  }));

  const guideEntries: MetadataRoute.Sitemap = FIELD_GUIDE.map((a) => ({
    url: `${base}/field-guide/${a.slug}`,
    changeFrequency: "monthly",
    priority: 0.5,
  }));

  return [...staticEntries, ...locationEntries, ...guideEntries, ...vehicleEntries];
}
