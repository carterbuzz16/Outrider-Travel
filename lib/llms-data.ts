import "server-only";
import { formatDateRange, getPublishedTrips } from "@/lib/trips";
import { SPRING_BREAK_WEEKS } from "@/lib/site-content";
import { SKI, SPRING_BREAK_LINE, tripsOnLine } from "@/lib/trip-lines";
import type { ClubFacts } from "@/lib/llms";

/**
 * The club trips' live dates and lowest price for /llms.txt, read the way the
 * home page reads them: published departures that are still selling. A failed
 * read gives no dates and no price rather than wrong ones. Spring break's weeks
 * are announced before its trips are published, so they show either way.
 */
export async function clubFacts(): Promise<{ ski: ClubFacts; spring: ClubFacts }> {
  let published: Awaited<ReturnType<typeof getPublishedTrips>> = [];
  try {
    published = await getPublishedTrips();
  } catch (err) {
    console.error("llms.txt: published trips could not be read.", err);
  }
  const open = published.filter((trip) => trip.status !== "soldOut");
  const facts = (trips: typeof open): ClubFacts => {
    const prices = trips.map((trip) => trip.priceFrom).filter((amount) => amount > 0);
    return {
      dates: trips.length > 0 ? trips.map((trip) => formatDateRange(trip.startDate, trip.endDate)).join(" or ") : null,
      priceFrom: prices.length > 0 ? Math.min(...prices) : null,
    };
  };
  const ski = facts(tripsOnLine(open, SKI));
  const spring = facts(tripsOnLine(open, SPRING_BREAK_LINE));
  if (!spring.dates && tripsOnLine(published, SPRING_BREAK_LINE).length === 0) {
    spring.dates = SPRING_BREAK_WEEKS.map((week) => formatDateRange(week.startDate, week.endDate)).join(" or ");
  }
  return { ski, spring };
}
