import type { GroupType, Vibe } from "@/lib/trip-request";
import type { Pending } from "@/lib/todo";

/**
 * Trip ideas (1 December 2026): examples of custom trips Outrider can build,
 * shown on /ideas and each on /ideas/[slug], every one with "Plan this trip",
 * which opens /plan with the place and the kind of trip filled in
 * (planHref in lib/trip-request.ts, idea=<slug>).
 *
 * These are ideas, not departures: nothing here is on sale, and nothing here
 * may read as a trip that has run, a partner, a price or a review. Facts only
 * Carter can supply are `null` with a `TODO(carter):` note (lib/todo.ts), and
 * the pages leave them out on the live site.
 *
 * To add an idea: add an entry below. The slug is its URL (/ideas/<slug>) and
 * must stay stable once published; the sitemap, llms.txt and "Plan this trip"
 * all read this list, so nothing else needs touching.
 */

export type TripIdea = {
  /** /ideas/<slug>. Lowercase words joined by hyphens (IDEA_SLUG). */
  slug: string;
  /** The idea's name, e.g. "Napa Valley weekend". */
  name: string;
  /** Where, as a person says it: "Napa Valley, California". */
  place: string;
  /** Pre-filled into /plan's "Where?" box. */
  destination: string;
  /** Who it suits, for the filters and the use-case pages. */
  groupTypes: GroupType[];
  /** Pre-ticked on /plan. */
  vibes: Vibe[];
  /** When it works, e.g. "March to May". */
  season: string;
  /** Typical length, e.g. "3 nights". */
  length: string;
  /** One sentence that answers "what is this trip?" on its own (it opens the page and is what AI answers quote). */
  summary: string;
  /** A few short paragraphs. */
  body: string[];
  /** A sample shape for the days. Null until written. */
  itinerary: Pending<{ day: string; plan: string }[]>;
  /** "From" price per person, in dollars, only where Carter has given one. */
  fromPrice: Pending<number>;
  /** Photograph, only one Outrider is licensed to use (see public/images CREDITS). Null until supplied. */
  image: Pending<{ src: string; alt: string; position?: string }>;
};

export const TRIP_IDEAS: TripIdea[] = [];

export function tripIdeaBySlug(slug: string | null | undefined): TripIdea | undefined {
  if (!slug) return undefined;
  return TRIP_IDEAS.find((idea) => idea.slug === slug);
}
