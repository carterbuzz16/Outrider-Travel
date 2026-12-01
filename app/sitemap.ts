import type { MetadataRoute } from "next";
import { getAppUrl } from "@/lib/site-url";
import { getPublishedTrips, tripPath } from "@/lib/trips";
import { TRIP_DETAILS_OPEN } from "@/lib/booking-window";
import { TRIP_LINES } from "@/lib/trip-lines";
import { USE_CASES } from "@/lib/use-cases";
import { TRIP_IDEAS } from "@/lib/trip-ideas";

/*
 * Static marketing pages plus one entry per published trip. Draft trips are
 * excluded for free: getPublishedTrips only ever returns published ones.
 *
 * Revalidated on the same cadence as the trip pages, so publishing a departure
 * in the admin puts it in the sitemap without a redeploy.
 */
export const revalidate = 300;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = getAppUrl();
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${base}/`, lastModified: now, changeFrequency: "weekly", priority: 1 },
    // Custom trips (1 December 2026): the request, how it works, one page per
    // kind of group and every trip idea. Each list is read from its content
    // file, so a new use case or idea is in the sitemap without touching this.
    { url: `${base}/plan`, lastModified: now, changeFrequency: "monthly", priority: 0.9 },
    { url: `${base}/plan/how-it-works`, lastModified: now, changeFrequency: "monthly", priority: 0.8 },
    ...USE_CASES.map((useCase) => ({
      url: `${base}/plan/${useCase.slug}`,
      lastModified: now,
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
    { url: `${base}/ideas`, lastModified: now, changeFrequency: "monthly", priority: 0.7 },
    ...TRIP_IDEAS.map((idea) => ({
      url: `${base}/ideas/${idea.slug}`,
      lastModified: now,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
    { url: `${base}/trips`, lastModified: now, changeFrequency: "weekly", priority: 0.9 },
    { url: `${base}/waitlist`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    { url: `${base}/destinations`, lastModified: now, changeFrequency: "monthly", priority: 0.8 },
    // Public before launch as well: both carry dates only until then.
    { url: `${base}/telluride`, lastModified: now, changeFrequency: "weekly", priority: 0.9 },
    { url: `${base}/spring-break`, lastModified: now, changeFrequency: "weekly", priority: 0.9 },
    { url: `${base}/flights`, lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { url: `${base}/about`, lastModified: now, changeFrequency: "monthly", priority: 0.7 },
    { url: `${base}/ambassador`, lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { url: `${base}/partners`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: `${base}/campuses`, lastModified: now, changeFrequency: "monthly", priority: 0.4 },
    { url: `${base}/faq`, lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { url: `${base}/contact`, lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { url: `${base}/terms`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
    { url: `${base}/privacy`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
    { url: `${base}/assumption-of-risk`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
  ];

  // No point advertising URLs that 404 until launch.
  if (!TRIP_DETAILS_OPEN) return staticRoutes;

  let tripRoutes: MetadataRoute.Sitemap = [];
  try {
    const trips = await getPublishedTrips();
    // Only departures with a page of their own: a Telluride or spring break one
    // lands on its line's page, which is already listed above.
    const linePages = new Set(TRIP_LINES.map((line) => line.path));
    tripRoutes = trips.filter((trip) => !linePages.has(tripPath(trip))).map((trip) => ({
      url: `${base}${tripPath(trip)}`,
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    }));
  } catch (err) {
    // A sitemap missing its trip entries is far better than a 500 that makes
    // search engines drop the whole file.
    console.error("Sitemap: failed to load published trips.", err);
  }

  return [...staticRoutes, ...tripRoutes];
}
