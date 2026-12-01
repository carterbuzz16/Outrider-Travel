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

/*
 * The first ideas (1 December 2026). Places that suit college groups, spread
 * across every vibe the form offers (ski, beach, city, golf, food and wine, a
 * formal) and every kind of group, Telluride and Punta Cana left out because
 * they are the clubs. The facts about each place are public and checkable, and
 * kept conservative. No hotel, venue or company is named: naming one would
 * read as a partnership Outrider does not have. The itineraries are sample
 * shapes, not bookings. Photographs are stock friend groups from
 * public/images/people (CREDITS.md), used only where the picture says nothing
 * about a particular place; the rest wait for Carter's own.
 */
export const TRIP_IDEAS: TripIdea[] = [
  {
    slug: "park-city-ski-weekend",
    name: "Park City ski weekend",
    place: "Park City, Utah",
    destination: "Park City, Utah",
    groupTypes: ["fraternity", "sorority", "friends", "senior"],
    vibes: ["ski", "city"],
    season: "December to March",
    length: "3 or 4 nights",
    summary:
      "A ski weekend in Park City, Utah: two big ski areas, an old mining Main Street, and under an hour from the Salt Lake City airport.",
    body: [
      "Park City is the easy version of a big-mountain trip. The flight lands in Salt Lake City, the drive up is short, and you can be skiing the next morning.",
      "Days on the mountain, dinners on Main Street at night. It works for a group with first timers and strong skiers in it, because there is terrain for both.",
    ],
    itinerary: [
      { day: "Day 1", plan: "Fly into Salt Lake City, ride up to Park City, pick up rentals, dinner together." },
      { day: "Day 2", plan: "A full day on the mountain. Lessons for anyone who wants one." },
      { day: "Day 3", plan: "Ski the morning, take the afternoon off, Main Street at night." },
      { day: "Day 4", plan: "One last run if there is time, then back down to the airport." },
    ],
    // TODO(carter): from price
    fromPrice: null,
    image: {
      src: "/images/people/chairlift-dusk.jpg",
      alt: "Three friends riding a chairlift up a lit run at dusk, between dark pines.",
      position: "50% 50%",
    },
  },
  {
    slug: "napa-valley-weekend",
    name: "Napa Valley weekend",
    place: "Napa Valley, California",
    destination: "Napa Valley, California",
    groupTypes: ["sorority", "friends", "senior", "formal"],
    vibes: ["food-wine", "formal-venue"],
    season: "Spring, or early fall for the harvest",
    length: "3 nights",
    summary:
      "A food and wine weekend in Napa Valley, California, about an hour north of San Francisco, for groups who are all 21 or over.",
    body: [
      "Long lunches, a dinner the whole group sits down to, and afternoons out in the vineyards. It is a slower trip, and that is the point.",
      "Every tasting is 21 and over, so this one is for groups where everyone is. It also makes a good setting for a formal: one dressed-up dinner in the middle of the weekend.",
    ],
    itinerary: [
      { day: "Day 1", plan: "Fly into San Francisco, drive up the valley, dinner together." },
      { day: "Day 2", plan: "Two tastings with lunch in between, a free evening." },
      { day: "Day 3", plan: "A slow morning, the afternoon out, then the big dinner." },
      { day: "Day 4", plan: "Breakfast, then back to the airport." },
    ],
    // TODO(carter): from price
    fromPrice: null,
    // TODO(carter): a Napa photograph Outrider is licensed to use (no posed stock, no close-ups of drinks).
    image: null,
  },
  {
    slug: "nashville-weekend",
    name: "Nashville weekend",
    place: "Nashville, Tennessee",
    destination: "Nashville, Tennessee",
    groupTypes: ["sorority", "fraternity", "friends", "formal", "senior"],
    vibes: ["city", "formal-venue"],
    season: "Year round, easiest in spring and fall",
    length: "2 or 3 nights",
    summary:
      "A city weekend in Nashville, Tennessee: live music from lunch onward, good food, and a short flight from most of the South and Midwest.",
    body: [
      "Music City is built for a group. There is something on every night, and most of it is walkable from the middle of town.",
      "It is one of the easiest places to take a formal. Dinner and the dance on the Saturday, the rest of the weekend in the city around it.",
    ],
    itinerary: [
      { day: "Day 1", plan: "Arrive, check in, dinner and live music downtown." },
      { day: "Day 2", plan: "A late breakfast, an afternoon out in the neighborhoods, then the night out or the formal." },
      { day: "Day 3", plan: "Brunch together, then home." },
    ],
    // TODO(carter): from price
    fromPrice: null,
    // TODO(carter): a Nashville photograph Outrider is licensed to use.
    image: null,
  },
  {
    slug: "charleston-formal-weekend",
    name: "Charleston formal weekend",
    place: "Charleston, South Carolina",
    destination: "Charleston, South Carolina",
    groupTypes: ["formal", "sorority", "fraternity", "friends"],
    vibes: ["formal-venue", "city", "food-wine"],
    season: "March to May, September to November",
    length: "2 or 3 nights",
    summary:
      "A formal weekend in Charleston, South Carolina, one of the oldest cities in the country, with the dinner and the dance set in its historic downtown.",
    body: [
      "Charleston does dressed-up well. Old streets, a harbor at the end of them, and some of the best food in the South.",
      "The formal is the Saturday night. The rest of the weekend is the city: a long lunch, an afternoon by the water, and nowhere you need a car to get to.",
    ],
    itinerary: [
      { day: "Day 1", plan: "Arrive, check in, a group dinner downtown." },
      { day: "Day 2", plan: "A free morning, an afternoon by the water, then the formal." },
      { day: "Day 3", plan: "Brunch, then home." },
    ],
    // TODO(carter): from price
    fromPrice: null,
    // TODO(carter): a Charleston photograph Outrider is licensed to use.
    image: null,
  },
  {
    slug: "scottsdale-golf-weekend",
    name: "Scottsdale golf weekend",
    place: "Scottsdale, Arizona",
    destination: "Scottsdale, Arizona",
    groupTypes: ["fraternity", "friends", "senior"],
    vibes: ["golf", "city"],
    season: "October to April",
    length: "3 nights",
    summary:
      "A golf weekend in Scottsdale, Arizona: desert courses, warm days through the winter, and about twenty minutes from the Phoenix airport.",
    body: [
      "Scottsdale has golf on every side of town and sun most of the year. Summer is too hot to play in the afternoon, so this is a fall, winter and spring trip.",
      "Golf in the morning, the pool in the afternoon, dinner out at night. Not everyone has to play: the trip works for the ones who don't.",
    ],
    itinerary: [
      { day: "Day 1", plan: "Fly into Phoenix, check in, dinner together." },
      { day: "Day 2", plan: "An early round, the afternoon by the pool, a night out in Old Town." },
      { day: "Day 3", plan: "A second round or a desert morning, a free afternoon, a group dinner." },
      { day: "Day 4", plan: "Breakfast, then the airport." },
    ],
    // TODO(carter): from price
    fromPrice: null,
    // TODO(carter): a Scottsdale or desert golf photograph Outrider is licensed to use.
    image: null,
  },
  {
    slug: "new-orleans-weekend",
    name: "New Orleans weekend",
    place: "New Orleans, Louisiana",
    destination: "New Orleans, Louisiana",
    groupTypes: ["friends", "senior", "fraternity", "sorority"],
    vibes: ["city", "food-wine"],
    season: "October to May",
    length: "2 or 3 nights",
    summary:
      "A food and music weekend in New Orleans, Louisiana: Creole cooking, jazz most nights, and a city you can walk.",
    body: [
      "New Orleans is a city to eat your way through. Breakfast, lunch and dinner are the plan, and the music fills in the rest.",
      "We plan it as a weekend, not a bender: good tables, good neighborhoods beyond the French Quarter, and a place to stay you would want to come back to.",
    ],
    itinerary: [
      { day: "Day 1", plan: "Arrive, check in, dinner and live jazz." },
      { day: "Day 2", plan: "A late breakfast, an afternoon in the Garden District, a long dinner." },
      { day: "Day 3", plan: "Brunch together, then home." },
    ],
    // TODO(carter): from price
    fromPrice: null,
    // TODO(carter): a New Orleans photograph Outrider is licensed to use.
    image: null,
  },
  {
    slug: "30a-beach-weekend",
    name: "30A beach weekend",
    place: "30A, Florida",
    destination: "30A, Florida Panhandle",
    groupTypes: ["sorority", "friends", "senior"],
    vibes: ["beach"],
    season: "April to October",
    length: "3 or 4 nights",
    summary:
      "A beach weekend on 30A, the string of small towns along the Florida Panhandle coast between Destin and Panama City Beach, known for white sand and clear water.",
    body: [
      "30A is the beach trip without the high-rises. Small towns, bikes instead of cars, and a long stretch of white sand.",
      "It is close enough to drive from much of the South, which makes it an easy trip to get a whole group on.",
    ],
    itinerary: [
      { day: "Day 1", plan: "Arrive, settle in, dinner together." },
      { day: "Day 2", plan: "The beach all day, sunset, dinner in one of the towns." },
      { day: "Day 3", plan: "Bikes along the coast, an afternoon on the water, a group dinner." },
      { day: "Day 4", plan: "One last morning on the sand, then home." },
    ],
    // TODO(carter): from price
    fromPrice: null,
    image: {
      src: "/images/people/friends-beach-games.jpg",
      alt: "A friend flat on his back in the sand, laughing with his legs in the air, while others play a roundnet game behind him.",
      position: "50% 50%",
    },
  },
  {
    slug: "cabo-senior-trip",
    name: "Cabo senior trip",
    place: "Los Cabos, Mexico",
    destination: "Los Cabos, Mexico",
    groupTypes: ["senior", "friends", "fraternity", "sorority"],
    vibes: ["beach", "golf"],
    season: "Year round, best November to May",
    length: "4 nights",
    summary:
      "A senior trip to Los Cabos, Mexico, at the southern tip of the Baja California peninsula: desert meeting the ocean, and warm, dry weather most of the year.",
    body: [
      "One last trip with the people you started with. Cabo is far enough to feel like a real trip and easy to fly into.",
      "Days on the water and the beach, dinners out, and golf for anyone who plays. Everyone needs a passport.",
    ],
    itinerary: [
      { day: "Day 1", plan: "Fly into Los Cabos, check in, dinner together." },
      { day: "Day 2", plan: "The beach and the pool, sunset, a night out." },
      { day: "Day 3", plan: "A morning on the water, a free afternoon, a group dinner." },
      { day: "Day 4", plan: "Golf or the beach, your call, then a last dinner." },
      { day: "Day 5", plan: "Breakfast, then the airport." },
    ],
    // TODO(carter): from price
    fromPrice: null,
    image: {
      src: "/images/people/friends-beach-sunset.jpg",
      alt: "Four friends on blankets on the sand at sunset, the sun going down over the water behind them.",
      position: "50% 50%",
    },
  },
  {
    slug: "lisbon-study-abroad-weekend",
    name: "Lisbon study abroad weekend",
    place: "Lisbon, Portugal",
    destination: "Lisbon, Portugal",
    groupTypes: ["study-abroad", "friends"],
    vibes: ["city", "beach", "food-wine"],
    season: "March to June, September to October",
    length: "2 or 3 nights",
    summary:
      "A Lisbon weekend for friends studying abroad: a short flight from most of Western Europe, hills over the river, and beaches a train ride away.",
    body: [
      "When you are studying abroad, the weekends are the trip. Lisbon is one of the easiest to get a group to, and one of the best to land in.",
      "The city for a day, the coast for a day, and long dinners in between. We plan it from wherever your group is studying.",
    ],
    itinerary: [
      { day: "Day 1", plan: "Fly in, check in, dinner in the old town." },
      { day: "Day 2", plan: "The city on foot, a viewpoint at sunset, a long dinner." },
      { day: "Day 3", plan: "The train out to the coast, the beach, then the flight back." },
    ],
    // TODO(carter): from price
    fromPrice: null,
    // TODO(carter): a Lisbon photograph Outrider is licensed to use.
    image: null,
  },
];

export function tripIdeaBySlug(slug: string | null | undefined): TripIdea | undefined {
  if (!slug) return undefined;
  return TRIP_IDEAS.find((idea) => idea.slug === slug);
}
