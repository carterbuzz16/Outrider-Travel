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
  /**
   * The trip day by day: a title and what happens, with real, public places
   * in it (a ski area, a street, a landmark), so a visitor sees an actual plan.
   * Never a hotel, restaurant or company by name: that would read as a
   * partnership Outrider does not have. Null until written.
   */
  itinerary: Pending<{ day: string; title: string; plan: string }[]>;
  /** "From" price per person, in dollars, only where Carter has given one. */
  fromPrice: Pending<number>;
  /**
   * The place itself, full width at the top of the idea's page and on its
   * card. Only a photograph Outrider may use (public/images/ideas/CREDITS.md).
   * `position` is the object-position that keeps the subject in frame when
   * a wide screen crops a tall photograph.
   */
  image: Pending<IdeaPhoto>;
  /** Two or three more photographs of the trip, under the plan. */
  gallery: IdeaPhoto[];
};

/**
 * A photograph and its real pixel size. The size lets the gallery show each
 * photo whole, at its own shape, instead of cropping it into a box
 * (tests/custom-trip-content.test.ts checks it against the file).
 */
export type IdeaPhoto = { src: string; alt: string; width: number; height: number; position?: string };

/*
 * The ideas (1 December 2026; built out with photographs and day-by-day plans
 * on 4 December, Carter: "fully built out with pictures and actual plans").
 * Places that suit college groups, spread across every kind of trip (ski,
 * beach, city, golf, food and wine, a formal) and every kind of group,
 * Telluride and Punta Cana left out because they are the clubs.
 *
 * The facts about each place are public and checkable, and kept conservative:
 * drive times are from the main airport, rounded. The plans name places
 * anyone can visit (Lower Broadway, Rainbow Row, Camelback Mountain, Capri),
 * never a hotel, restaurant or company. They are sample plans, not bookings,
 * and the page says each trip is built around the group's own dates.
 * Photographs are Unsplash (public/images/ideas/CREDITS.md); the friend
 * groups from public/images/people fill in where the place's own photographs
 * have nobody in them.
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
      {
        day: "Day 1",
        title: "Up the canyon",
        plan: "Land in Salt Lake City and ride up Parleys Canyon to Park City, under an hour. Rentals are fitted that afternoon, so nobody spends the first morning in a line. Dinner together on Main Street.",
      },
      {
        day: "Day 2",
        title: "Park City Mountain",
        plan: "First chair at Park City Mountain, one of the biggest ski areas in the country, with lessons for anyone new to it. Lunch on the mountain, then ski down to the foot of Main Street at the end of the day.",
      },
      {
        day: "Day 3",
        title: "Deer Valley or the Olympic Park",
        plan: "A day at Deer Valley for the skiers (it is skis only, so snowboarders stay at Park City Mountain), or an afternoon at Utah Olympic Park, where the 2002 Winter Games held ski jumping and bobsled. A group dinner that night.",
      },
      {
        day: "Day 4",
        title: "One last run",
        plan: "A morning on the mountain if the flight allows, then back down the canyon to the airport.",
      },
    ],
    // TODO(carter): from price
    fromPrice: null,
    image: {
      src: "/images/ideas/park-city-town-lift.jpg",
      alt: "Park City's Main Street in winter, the Town Lift crossing over the old buildings toward the snowy ski runs above town.",
      width: 2200,
      height: 1760,
      position: "50% 55%",
    },
    gallery: [
      { src: "/images/ideas/park-city-skier.jpg", alt: "A skier carving down a wide groomed run under a clear sky, snowy ridges behind.", width: 1200, height: 1600 },
      { src: "/images/people/chairlift-dusk.jpg", alt: "Three friends riding a chairlift up a lit run at dusk, between dark pines.", width: 2400, height: 1600 },
      { src: "/images/ideas/park-city-main-street.jpg", alt: "Park City's Main Street, old brick and wooden storefronts climbing the hill.", width: 1200, height: 1800 },
    ],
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
      {
        day: "Day 1",
        title: "Up the valley",
        plan: "Fly into San Francisco and drive north over the Golden Gate Bridge, about an hour and a half to Napa. Check in, then dinner together in downtown Napa, along the river.",
      },
      {
        day: "Day 2",
        title: "Tastings and Yountville",
        plan: "Two tastings booked ahead, with a driver between them so nobody drives. Lunch in Yountville, the small town in the middle of the valley known for its restaurants. A free evening.",
      },
      {
        day: "Day 3",
        title: "Balloons and the big dinner",
        plan: "Up before sunrise for a hot air balloon over the valley, for anyone who wants it. A slow afternoon on bikes along the Napa Valley Vine Trail, then the dressed-up dinner the weekend is built around.",
      },
      {
        day: "Day 4",
        title: "Home",
        plan: "Breakfast in the valley, then back to the airport.",
      },
    ],
    // TODO(carter): from price
    fromPrice: null,
    image: {
      src: "/images/ideas/napa-vine-rows.jpg",
      alt: "Green vineyard rows running toward a mountain in Napa Valley on a sunny day.",
      width: 2400,
      height: 1600,
      position: "50% 60%",
    },
    gallery: [
      { src: "/images/ideas/napa-balloon.jpg", alt: "A hot air balloon drifting over golden fields and oaks in the early morning.", width: 1600, height: 1067 },
      { src: "/images/ideas/napa-vineyard-cypress.jpg", alt: "Rows of vines running toward a line of tall cypress trees and the hills of Napa Valley under a clear sky.", width: 1200, height: 1800 },
    ],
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
      {
        day: "Day 1",
        title: "Lower Broadway",
        plan: "Land in Nashville, about fifteen minutes from downtown. Dinner together, then live music on Lower Broadway, where the bands play from late morning until well past midnight.",
      },
      {
        day: "Day 2",
        title: "The Gulch, 12 South and the Ryman",
        plan: "A late breakfast, then the murals and shops of The Gulch and 12 South. Hot chicken for lunch, because you are in Nashville. That night, a show at the Ryman Auditorium or the Grand Ole Opry, or the formal.",
      },
      {
        day: "Day 3",
        title: "Brunch and the Parthenon",
        plan: "Brunch together, a walk through Centennial Park past its full-size replica of the Parthenon, then home.",
      },
    ],
    // TODO(carter): from price
    fromPrice: null,
    image: {
      src: "/images/ideas/nashville-broadway-night.jpg",
      alt: "Lower Broadway in Nashville at night, neon signs lit down both sides of the street.",
      width: 2400,
      height: 1603,
      position: "50% 60%",
    },
    gallery: [
      { src: "/images/ideas/nashville-street.jpg", alt: "The Ryman Auditorium's red brick front and tall arched windows, people walking past.", width: 1200, height: 1800 },
      { src: "/images/ideas/nashville-skyline-dusk.jpg", alt: "The Nashville skyline at dusk, the city lights coming on.", width: 1600, height: 897 },
    ],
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
      {
        day: "Day 1",
        title: "South of Broad",
        plan: "Fly into Charleston, about twenty minutes from downtown. Walk the Battery and Rainbow Row as the light goes gold, then a group dinner downtown.",
      },
      {
        day: "Day 2",
        title: "The formal",
        plan: "A slow morning on King Street, then the afternoon at Waterfront Park and the Pineapple Fountain. Photos before dinner, then dinner and the dance at a historic venue downtown.",
      },
      {
        day: "Day 3",
        title: "Fort Sumter or Folly Beach",
        plan: "Brunch, then the ferry out to Fort Sumter, where the Civil War began, or a last morning at Folly Beach before the flight home.",
      },
    ],
    // TODO(carter): from price
    fromPrice: null,
    image: {
      src: "/images/ideas/charleston-rainbow-row.jpg",
      alt: "Pastel row houses on a Charleston street, a white church steeple rising behind them.",
      width: 2400,
      height: 1800,
      position: "50% 45%",
    },
    gallery: [
      { src: "/images/ideas/charleston-pineapple-fountain.jpg", alt: "The Pineapple Fountain in Charleston's Waterfront Park, water spilling over its leaves, palms behind.", width: 1200, height: 1600 },
      { src: "/images/ideas/charleston-bridge-golden-hour.jpg", alt: "The Ravenel Bridge over the Cooper River at golden hour.", width: 1600, height: 899 },
    ],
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
      {
        day: "Day 1",
        title: "Into the desert",
        plan: "Land at Phoenix Sky Harbor, about twenty minutes from Scottsdale. Check in, an hour at the pool, then dinner in Old Town.",
      },
      {
        day: "Day 2",
        title: "First round",
        plan: "An early tee time on a desert course, saguaros along the fairways. The afternoon by the pool, then a night out in Old Town.",
      },
      {
        day: "Day 3",
        title: "Camelback",
        plan: "A sunrise hike up Camelback Mountain for anyone who wants it: steep, rocky, and the whole valley below from the top. A second round for the golfers, the pool for everyone else, and a group dinner.",
      },
      {
        day: "Day 4",
        title: "Home",
        plan: "Breakfast, then the short ride back to the airport.",
      },
    ],
    // TODO(carter): from price
    fromPrice: null,
    image: {
      src: "/images/ideas/scottsdale-desert-golf.jpg",
      alt: "Saguaro cactus above a desert golf course in the Phoenix valley, mountains in the distance.",
      width: 2400,
      height: 1600,
      position: "50% 55%",
    },
    gallery: [
      { src: "/images/ideas/scottsdale-camelback.jpg", alt: "Camelback Mountain's red rock catching the last light, desert scrub in the foreground.", width: 1200, height: 1800 },
      { src: "/images/ideas/scottsdale-summit.jpg", alt: "A hiker sitting on the rocks at the top of Camelback Mountain, looking out over the valley.", width: 1600, height: 1200 },
    ],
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
      {
        day: "Day 1",
        title: "Down to the coast",
        plan: "Fly into Destin or Panama City, each under an hour from 30A, or drive down. Settle into the house, bikes for everyone, dinner together.",
      },
      {
        day: "Day 2",
        title: "Beach day",
        plan: "Chairs and umbrellas set up on the sand, the whole day on the beach, sunset over the Gulf, then dinner in Seaside.",
      },
      {
        day: "Day 3",
        title: "Bikes and the dune lakes",
        plan: "Bike the Timpoochee Trail between the towns. In the afternoon, paddleboards on one of the coastal dune lakes, a kind of lake found in only a few places in the world. Dinner in Rosemary Beach.",
      },
      {
        day: "Day 4",
        title: "Last morning",
        plan: "One more morning on the sand, then home.",
      },
    ],
    // TODO(carter): from price
    fromPrice: null,
    image: {
      src: "/images/ideas/30a-emerald-water.jpg",
      alt: "Emerald water off a white sand beach on 30A, beach houses along the dunes behind, seen from above.",
      width: 2400,
      height: 1350,
      position: "50% 40%",
    },
    gallery: [
      { src: "/images/ideas/30a-seaside-post-office.jpg", alt: "Seaside's little white post office with its columns and flag, palms around it.", width: 1200, height: 1798 },
      { src: "/images/people/friends-beach-games.jpg", alt: "A friend flat on his back in the sand, laughing with his legs in the air, while others play a roundnet game behind him.", width: 1800, height: 1350 },
      { src: "/images/ideas/30a-rosemary-beach.jpg", alt: "A Rosemary Beach street of white and blue houses lined with palms.", width: 1200, height: 1800 },
    ],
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
      {
        day: "Day 1",
        title: "Land in Cabo",
        plan: "Fly into Los Cabos, about forty-five minutes from Cabo San Lucas. The pool, then dinner together.",
      },
      {
        day: "Day 2",
        title: "El Arco",
        plan: "A boat out to El Arco, the rock arch at Land's End, with a stop at Lover's Beach. The afternoon by the pool, then dinner at sunset.",
      },
      {
        day: "Day 3",
        title: "On the water",
        plan: "Snorkeling at Chileno Bay or Santa María Bay, two of the beaches on this coast calm enough to swim. From December to April, whale watching instead: humpbacks come to these waters for the winter.",
      },
      {
        day: "Day 4",
        title: "Your call",
        plan: "Golf on one of the courses along the coast, or a day up the Pacific side to Todos Santos, about an hour north. A last big dinner together.",
      },
      {
        day: "Day 5",
        title: "Home",
        plan: "Breakfast, then the airport.",
      },
    ],
    // TODO(carter): from price
    fromPrice: null,
    image: {
      src: "/images/ideas/cabo-el-arco.jpg",
      alt: "El Arco, the rock arch at Land's End in Cabo San Lucas, over clear turquoise water.",
      width: 2400,
      height: 1600,
      position: "50% 50%",
    },
    gallery: [
      { src: "/images/ideas/cabo-boat-arch.jpg", alt: "A small boat passing under the cliffs at Land's End at sunset.", width: 1200, height: 2132 },
      { src: "/images/people/friends-beach-sunset.jpg", alt: "Four friends on blankets on the sand at sunset, the sun going down over the water behind them.", width: 1800, height: 1350 },
      { src: "/images/ideas/cabo-aerial.jpg", alt: "Turquoise water and white sand around the rocks at Land's End, seen from above.", width: 1600, height: 900 },
    ],
  },
  {
    slug: "amalfi-coast-senior-trip",
    name: "Amalfi Coast senior trip",
    place: "Amalfi Coast, Italy",
    destination: "Amalfi Coast, Italy",
    groupTypes: ["senior", "friends", "sorority"],
    vibes: ["beach", "food-wine"],
    season: "May to September",
    length: "5 nights",
    summary:
      "A senior trip to Italy's Amalfi Coast: Positano on its cliff over the sea, a boat of your own to Capri, and an hour and a half from the Naples airport.",
    // Carter, 4 December 2026: senior trips need something in Europe, and "we
    // are still a high end company".
    body: [
      "The Europe trip for the end of senior year. Positano for the week, the sea every day, and dinners that run late on terraces over the water.",
      "It is planned the way a trip like this should be: a car waiting when you land, a boat for the group on the Capri day, and the tables worth having held for you. Everyone needs a passport.",
    ],
    itinerary: [
      {
        day: "Day 1",
        title: "Into Positano",
        plan: "Land in Naples and ride along the coast to Positano, about an hour and a half. Check in, then dinner together on a terrace over the water.",
      },
      {
        day: "Day 2",
        title: "Positano",
        plan: "A slow morning, then the day on the beach below the town, chairs and umbrellas set up for the group. The evening in Positano's lanes before dinner.",
      },
      {
        day: "Day 3",
        title: "Capri by boat",
        plan: "A private boat to Capri for the day: past the Faraglioni rocks, a swim off the boat, the Blue Grotto when the sea allows, lunch on the island, and back along the coast at sunset.",
      },
      {
        day: "Day 4",
        title: "The Path of the Gods",
        plan: "The Path of the Gods, the trail high above the coast, for anyone who wants the hike, then the afternoon back on the water. Dinner in Amalfi.",
      },
      {
        day: "Day 5",
        title: "Ravello",
        plan: "Up to Ravello, the town in the hills above Amalfi, for its gardens and the view straight down the coast. A last dressed-up dinner together.",
      },
      {
        day: "Day 6",
        title: "Home",
        plan: "Breakfast, then the car back to Naples for the flight home.",
      },
    ],
    // TODO(carter): from price
    fromPrice: null,
    image: {
      src: "/images/ideas/amalfi-positano.jpg",
      width: 2400,
      height: 1688,
      alt: "Positano's pastel houses stacked up the cliff under the mountains on Italy's Amalfi Coast.",
      position: "50% 60%",
    },
    gallery: [
      { src: "/images/ideas/amalfi-capri-boat.jpg", alt: "The bow of a boat heading for the Faraglioni rocks off Capri on a clear day.", width: 1200, height: 1798 },
      { src: "/images/ideas/amalfi-beach-umbrellas.jpg", alt: "Rows of blue and white umbrellas on a beach on the Amalfi Coast, seen from above.", width: 1600, height: 1067 },
      { src: "/images/ideas/amalfi-ravello.jpg", alt: "An umbrella pine over the turquoise sea from the gardens in Ravello, high above the coast.", width: 1600, height: 1067 },
    ],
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
      {
        day: "Day 1",
        title: "Alfama",
        plan: "Fly in. Lisbon's airport is about twenty minutes from the center. Sunset from a viewpoint over Alfama, the oldest neighborhood, then dinner in the old town.",
      },
      {
        day: "Day 2",
        title: "The city",
        plan: "Tram 28 up and down the hills, then Belém for the monastery, the tower and the custard tarts the neighborhood is known for. The afternoon at LX Factory, then a long dinner.",
      },
      {
        day: "Day 3",
        title: "Sintra or the coast",
        plan: "The train out to Sintra for its hilltop palaces, or to Cascais for the beach, each about forty minutes. Then the flight back to wherever you are studying.",
      },
    ],
    // TODO(carter): from price
    fromPrice: null,
    image: {
      src: "/images/ideas/lisbon-tram.jpg",
      alt: "A yellow Lisbon tram climbing a cobblestone street between old buildings.",
      width: 2400,
      height: 1600,
      position: "50% 55%",
    },
    gallery: [
      { src: "/images/ideas/lisbon-praca-do-comercio.jpg", alt: "The arch and yellow arcades of Praça do Comércio, people crossing the square.", width: 1600, height: 1067 },
      { src: "/images/ideas/lisbon-dusk.jpg", alt: "Lisbon's hills and rooftops at dusk, the city lights coming on.", width: 1600, height: 1067 },
    ],
  },
];

export function tripIdeaBySlug(slug: string | null | undefined): TripIdea | undefined {
  if (!slug) return undefined;
  return TRIP_IDEAS.find((idea) => idea.slug === slug);
}
