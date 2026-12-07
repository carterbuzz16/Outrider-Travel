import "server-only";
import { existsSync } from "node:fs";
import path from "node:path";

export { tierDisplayName } from "@/lib/tier-display";

/**
 * The rooms at The Peaks Resort behind each package, and their photographs.
 *
 * The owner's brief: people should see what they are getting for each tier,
 * the penthouse above all. The package names and prices live in the database
 * (edited in /admin); this is the room-level detail the database has no
 * column for, keyed by the tier's name. The DB names are "BASE", "MID",
 * "PENTHOUSE 702" and "PENTHOUSE 830"; matching ignores case and extra space,
 * and a tier with any other name simply gets no room panel. "TOP" (the single
 * top package the penthouses replaced) still resolves, to both penthouses, so
 * a departure not yet moved over keeps its room panel.
 *
 * The facts here restate TELLURIDE_ROOMS in lib/site-content.ts (as of
 * September 2026: BASE and MID share the same Two King room, four people or
 * two; each penthouse is its own package, a private four-bedroom penthouse
 * that one group of eight books whole, and guests choose 702 or 830). If the
 * rooming changes, change both, and ComparisonTable, VALUE_PROPS and the FAQ with
 * them.
 *
 * The penthouse facts are the resort's own listing for each unit, restated.
 * Both sleep eleven; Outrider puts exactly eight in either, so the site never
 * quotes eleven as a group size. Spa access and the ski valet are listed for
 * 830 only, so they are not claimed for 702.
 *
 * ---------------------------------------------------------------------------
 * PHOTOGRAPHS live in public/images/peaks/ (README.md there lists them). The
 * Two King room has one photograph, used by BASE and MID alike since it is
 * the same room. Each penthouse has its own set, hero first; the TOP fallback
 * shows 702's then 830's. To add a photo, drop the file in and add a line
 * below with alt text that says what is actually in the frame.
 *
 * Only files that exist are returned, checked on the server at render time,
 * so a missing photo is never a broken image: a room with none renders its
 * typographic panel instead (components/ui/RoomShowcase.tsx). On Vercel the
 * public folder is served from the CDN and is not in the server bundle, so
 * next.config.mjs traces public/images/peaks into the routes that call this;
 * a page added that uses it needs adding there too.
 * ---------------------------------------------------------------------------
 */

/**
 * "PENTHOUSE" is one penthouse sold as its own package; "TOP" is the old single
 * top package. "ZEMI" is spring break's room at Zemi Miches, a different hotel,
 * so it is never one of The Peaks' keys.
 */
export type RoomKey = "BASE" | "MID" | "PENTHOUSE" | "TOP" | "ZEMI";
export type RoomPhoto = { src: string; alt: string };
export type RoomFact = { label: string; value: string };

/** One of the two penthouses. */
export type Penthouse = {
  /** "702" */
  number: string;
  /** "Penthouse 702" */
  name: string;
  /** One line that sells it. */
  line: string;
  /** Short under the number on the typographic panel: "Three stories, 270° views". */
  panel: string;
  /** The at-a-glance numbers: "4" over "Bedrooms". */
  stats: { value: string; label: string }[];
  facts: RoomFact[];
  /** Existing files only, hero first. */
  photos: RoomPhoto[];
};

export type RoomMedia = {
  key: RoomKey;
  /** "The Two King room" */
  title: string;
  /** One line for a package card: "Four to a Room, in a Two King room". */
  summary: string;
  /** What this room is, and what it adds over the one below it. */
  upgrade: string;
  /** The headline figure for the typographic panel: "4" over "to a room". */
  figure: { value: string; unit: string };
  facts: RoomFact[];
  /** Existing files only, hero first. Empty until the photographs arrive. */
  photos: RoomPhoto[];
  /** PENTHOUSE: the one penthouse this package is. TOP: both. */
  penthouses?: Penthouse[];
  /** PENTHOUSE and TOP: what both penthouses share, said once under the pair. */
  shared?: string;
};

type PenthouseSource = Omit<Penthouse, "photos"> & { wanted: RoomPhoto[] };
type RoomSource = Omit<RoomMedia, "key" | "photos" | "penthouses"> & {
  key: RoomKey;
  wanted: RoomPhoto[];
  penthouses?: PenthouseSource[];
};

const PROPERTY_FACT: RoomFact = { label: "Where", value: "The Peaks Resort, ski-in and ski-out" };

/** The package promise, the same words on every penthouse surface. */
const WHOLE_PENTHOUSE = "Eight of you, the whole penthouse";

const PENTHOUSE_SHARED =
  "Each penthouse has an elevator and ski-in, ski-out access, and you have the run of the resort's pool, hot tub and exercise room.";

/**
 * The Two King room, the same room behind Four to a Room and Two to a Room.
 * The resort's own photographs (September 2026), hero first: it is the
 * checkout thumbnail, so it is the one that shows both beds. Named
 * two-king-room-* rather than reusing two-king-1.jpg: the image optimizer and
 * browsers cache by URL, and the old photograph kept showing under its name.
 */
const TWO_KING_PHOTOS: RoomPhoto[] = [
  {
    src: "/images/peaks/two-king-room-1.jpg",
    alt: "A Two King room at The Peaks: two white king beds against tall leather headboards, and a sliding door onto a balcony over the pines.",
  },
  {
    src: "/images/peaks/two-king-room-2.jpg",
    alt: "A king bed and a cream armchair beside the sliding door, the balcony and its chairs outside among pines and yellow aspens.",
  },
  {
    src: "/images/peaks/two-king-room-3.jpg",
    alt: "The bathroom: a long double vanity in dark wood under a wood-framed mirror, and a glass-walled walk-in shower.",
  },
  {
    src: "/images/peaks/two-king-room-4.jpg",
    alt: "The view from the balcony: aspens in fall color, tall pines, and the San Juan peaks rising behind Mountain Village.",
  },
];

const P702: PenthouseSource = {
  number: "702",
  name: "Penthouse 702",
  line: "Three bedrooms on one main level and a fourth upstairs, around one big open room for cooking, eating and hanging out, with Mt. Wilson and the San Sophia range filling the windows.",
  panel: "Four bedrooms, Mt. Wilson views",
  stats: [
    { value: "4", label: "Bedrooms" },
    { value: "4.5", label: "Baths" },
    { value: "3", label: "King beds" },
    { value: "2", label: "Dining areas" },
  ],
  facts: [
    {
      label: "Beds",
      value:
        "Three kings (one splits into two twins) and two fulls upstairs. Every bedroom has its own bath.",
    },
    {
      label: "Views",
      value:
        "Mt. Wilson and the San Sophia range from the living space, the Mountain Village core from the family room",
    },
    {
      label: "Standouts",
      value:
        "A primary bath with a soaking tub, steam shower and double sinks. A full kitchen with a gas range and breakfast bar. A separate family room with couches and a TV. Central air.",
    },
  ],
  wanted: [
    {
      src: "/images/peaks/penthouse-702-1.jpg",
      alt: "The great room in Penthouse 702: two dining tables, leather sofas, a stone fireplace with bookshelves and a vaulted wood ceiling with skylights, and a wall of windows onto the mountains at dusk.",
    },
    // The owner's second set (September 2026), -4 to -10, slotted in so the
    // gallery walks through the place: living, dining, kitchen, then the
    // bedrooms and baths, then the family room and the entry.
    {
      src: "/images/peaks/penthouse-702-4.jpg",
      alt: "The living room in Penthouse 702: leather sofas and armchairs on a patterned rug, a wood-plank ceiling, and angled windows onto the mountains at dusk.",
    },
    {
      src: "/images/peaks/penthouse-702-2.jpg",
      alt: "A long dining table in Penthouse 702 set for ten under an iron chandelier, with floor-to-ceiling windows onto the mountains at dusk.",
    },
    {
      src: "/images/peaks/penthouse-702-5.jpg",
      alt: "A dining table set for breakfast, the stone fireplace and bookshelves behind it, and the kitchen with a granite breakfast bar under a vaulted wood ceiling.",
    },
    {
      src: "/images/peaks/penthouse-702-3.jpg",
      alt: "The kitchen in Penthouse 702, with a breakfast bar and granite counters, a dining table on a red rug, and the stairs up to the fourth bedroom.",
    },
    {
      src: "/images/peaks/penthouse-702-6.jpg",
      alt: "The primary bedroom: a king bed, two plaid armchairs by a wide window, and the peaks outside at dusk.",
    },
    {
      src: "/images/peaks/penthouse-702-7.jpg",
      alt: "The primary bath: a double vanity with bronze sinks, and a soaking tub under a window onto the mountains.",
    },
    {
      src: "/images/peaks/penthouse-702-8.jpg",
      alt: "A bedroom with two twin beds on rustic wood-and-iron frames, and a window seat looking out at the mountains.",
    },
    {
      src: "/images/peaks/penthouse-702-9.jpg",
      alt: "The family room: a leather sofa, a wood coffee table and cabinetry, and a window seat looking over Mountain Village to the peaks.",
    },
    {
      src: "/images/peaks/penthouse-702-10.jpg",
      alt: "The entry hall: wide-plank floors, French doors to the family room, and a staircase with an iron railing cut in a forest and elk scene.",
    },
  ],
};

const P830: PenthouseSource = {
  number: "830",
  name: "Penthouse 830",
  line: "Three floors at the very top of The Peaks, with a view that wraps 270 degrees around the mountains.",
  panel: "Three stories, 270° views",
  stats: [
    { value: "4", label: "Bedrooms" },
    { value: "4", label: "Baths" },
    { value: "3", label: "Stories" },
    { value: "270°", label: "Views" },
  ],
  facts: [
    { label: "Beds", value: "A king, a king, a convertible king and two bunk beds" },
    {
      label: "Views",
      value: "Mt. Wilson, the Telluride Golf Course, the ski resort and the San Sophia range",
    },
    {
      label: "Standouts",
      value:
        "The top floor of the building. Your own laundry. Complimentary access to The Peaks Spa and The Peaks Ski Valet.",
    },
  ],
  wanted: [
    {
      src: "/images/peaks/penthouse-830-1.jpg",
      alt: "The top-floor great room in Penthouse 830 under a peaked log-beam ceiling and an antler chandelier, with windows on every side over Mountain Village in fall, a long dining table and a kitchen island.",
    },
    // The owner's second set (September 2026), -4 to -7, slotted in room by
    // room: living room, the bedrooms, a bath, then the bunk room.
    {
      src: "/images/peaks/penthouse-830-4.jpg",
      alt: "The living room in Penthouse 830: leather sofas around a wide wood chest, a fireplace under the TV, and windows onto snow-capped peaks and the aspens.",
    },
    {
      src: "/images/peaks/penthouse-830-2.jpg",
      alt: "The primary bedroom in Penthouse 830: a king bed under a coffered ceiling, with windows onto Mt. Wilson and the aspens.",
    },
    {
      src: "/images/peaks/penthouse-830-5.jpg",
      alt: "A bedroom with a king bed against a tall tufted leather headboard, and a sliding door onto a balcony over the valley.",
    },
    {
      src: "/images/peaks/penthouse-830-6.jpg",
      alt: "A king bed with a red throw, a sliding door to the balcony, and the valley and cliffs outside at dusk.",
    },
    {
      src: "/images/peaks/penthouse-830-7.jpg",
      alt: "A bathroom with a double vanity in dark wood, a wood-framed mirror and a glass-walled shower.",
    },
    {
      src: "/images/peaks/penthouse-830-3.jpg",
      alt: "The bunk room in Penthouse 830: two bunk beds, each with a full bed below and striped blankets, and a window onto the valley.",
    },
  ],
};

/** One penthouse, sold as its own package. */
function penthousePackage(p: PenthouseSource, summaryTail: string): RoomSource {
  return {
    key: "PENTHOUSE",
    title: p.name,
    summary: `${WHOLE_PENTHOUSE}. ${summaryTail}`,
    upgrade: p.line,
    figure: { value: p.number, unit: "the whole penthouse" },
    facts: [{ label: "Sharing", value: WHOLE_PENTHOUSE }, ...p.facts, PROPERTY_FACT],
    shared: PENTHOUSE_SHARED,
    wanted: [],
    penthouses: [p],
  };
}

/*
 * Spring break's one package so far (3 November 2026), the tier named "TWO TO A
 * ROOM" in the database. The rest of this file is The Peaks; this is Zemi Miches,
 * under its own key, so nothing that asks about The Peaks' rooms picks it up.
 *
 * Hilton's standard room with two queen beds (Carter, 3 November 2026), so no view
 * is claimed. It renders at the `card` and `thumb` sizes, the only ones
 * checkout, the pay page and /spring-break use. The panel's
 * larger sizes print "The Peaks Resort", and RoomShowcase, which uses them, only
 * shows this key's room on a Telluride page, which it never is.
 *
 * Upgrades (an ocean view, Club Azure) are new tiers with new names, added below
 * with their own entries. A photograph goes in `wanted`, from a new folder under
 * public/images, and that folder then needs tracing into /spring-break,
 * /bookings/new and /bookings/[id]/pay in next.config.mjs (see the note above).
 */
const ZEMI_TWO_TO_A_ROOM: RoomSource = {
  key: "ZEMI",
  title: "The Two Queen room",
  summary: "Two to a Room, in a Two Queen room at Zemi Miches",
  upgrade: "A Two Queen room at Zemi Miches, shared by two of you.",
  figure: { value: "2", unit: "to a room" },
  facts: [
    { label: "Room", value: "Tropical View" },
    { label: "Beds", value: "Two queens" },
    { label: "Sharing", value: "Two to a room" },
  ],
  // The resort's own photographs of this room category, from its library (OKed in
  // writing, 4 November 2026). next.config.mjs traces these for the pages that read them.
  wanted: [
    {
      src: "/images/spring/zemi-room-two-queens.jpg",
      alt: "A Tropical View room at Zemi Miches with two queen beds, a textured stone feature wall and a balcony door open to the palms.",
    },
    {
      src: "/images/spring/zemi-room-two-queens-2.jpg",
      alt: "The same room from the door: two queen beds with mustard pillows, a table by the balcony and palms outside.",
    },
    {
      src: "/images/spring/zemi-room-bath.jpg",
      alt: "The bathroom: two lit oval mirrors over a double vanity, with a textured stone wall behind.",
    },
  ],
};

const ROOMS: Record<string, RoomSource> = {
  "TWO TO A ROOM": ZEMI_TWO_TO_A_ROOM,
  BASE: {
    key: "BASE",
    title: "The Two King room",
    summary: "Four to a Room, in a Two King room",
    upgrade:
      "Where every package starts. A Two King room at The Peaks, shared by four of you, two to a bed, with the rest of the group under the same roof.",
    figure: { value: "4", unit: "to a room" },
    facts: [
      { label: "Beds", value: "Two kings" },
      { label: "Sharing", value: "Four, two to a bed" },
      PROPERTY_FACT,
    ],
    wanted: TWO_KING_PHOTOS,
  },
  MID: {
    key: "MID",
    title: "The Two King room, for two",
    summary: "Two to a Room, in the same Two King room",
    upgrade:
      "The same Two King room with half the people in it, so each of you has a king bed of your own.",
    figure: { value: "2", unit: "to a room" },
    facts: [
      { label: "Beds", value: "Two kings" },
      { label: "Sharing", value: "Two, a king bed each" },
      PROPERTY_FACT,
    ],
    wanted: TWO_KING_PHOTOS,
  },
  "PENTHOUSE 702": penthousePackage(P702, "Four bedrooms, 4.5 baths."),
  "PENTHOUSE 830": penthousePackage(P830, "Three stories, 270° views."),
  TOP: {
    key: "TOP",
    title: "The penthouse",
    summary: "Private four-bedroom penthouse for your group of eight",
    upgrade:
      "A four-bedroom penthouse at The Peaks, held for your group of eight and nobody else. 702 keeps three bedrooms on one main level with a fourth upstairs. 830 spreads over three stories.",
    figure: { value: "8", unit: "your group only" },
    facts: [
      { label: "Sharing", value: "Your group of eight and nobody else" },
      { label: "Which one", value: "Penthouse 702 or 830" },
      PROPERTY_FACT,
    ],
    shared: PENTHOUSE_SHARED,
    wanted: [],
    penthouses: [P702, P830],
  },
};

/** "Penthouse  702 " and "PENTHOUSE 702" are the same name. */
function normalise(tierName: string): string {
  return tierName.trim().replace(/\s+/g, " ").toUpperCase();
}

/** The kind of room behind a package, or null for a name this file does not know. */
export function roomKeyFor(tierName: string): RoomKey | null {
  return ROOMS[normalise(tierName)]?.key ?? null;
}

function fileExists(src: string): boolean {
  try {
    return existsSync(path.join(process.cwd(), "public", src));
  } catch {
    return false;
  }
}

const existing = (photos: RoomPhoto[]) => photos.filter((photo) => fileExists(photo.src));

/** The room behind a package, with only the photographs that exist, or null. */
export function getRoomMedia(tierName: string): RoomMedia | null {
  const source = ROOMS[normalise(tierName)];
  if (!source) return null;
  const { wanted, penthouses, ...room } = source;
  if (!penthouses) return { ...room, photos: existing(wanted) };

  const resolved: Penthouse[] = penthouses.map(({ wanted: shots, ...p }) => ({
    ...p,
    photos: existing(shots),
  }));
  return {
    ...room,
    penthouses: resolved,
    photos: [...existing(wanted), ...resolved.flatMap((p) => p.photos)],
  };
}

/**
 * How a package sits in the package table: the two penthouses are grouped
 * under one heading, everything else stands alone. Spread into a TierView.
 */
export function tierGrouping(
  tierName: string,
  /** How many penthouse packages the departure has. Not every date has both (January has 702 only). */
  penthouseCount = 2,
): { group: string | null; groupNote: string | null } {
  return roomKeyFor(tierName) === "PENTHOUSE"
    ? {
        group: "The penthouse",
        groupNote:
          penthouseCount > 1
            ? "Choose 702 or 830. Eight of you get the whole penthouse, and nobody else stays in it."
            : "Eight of you get the whole penthouse, and nobody else stays in it.",
      }
    : { group: null, groupNote: null };
}

/** How many of these packages are penthouses, for tierGrouping. */
export function countPenthouses(tiers: { name: string }[]): number {
  return tiers.filter((tier) => roomKeyFor(tier.name) === "PENTHOUSE").length;
}

/**
 * A penthouse another group has booked. For now that is the tier being full,
 * which is what a whole-group booking of eight makes it; the reservation
 * logic that decides it properly (a group code getting back in) replaces this.
 *
 * Not one whose capacity is 0: that is a penthouse withdrawn in /admin/trips
 * (January's 702, released to the hotel on 4 Nov 2026), which nobody booked.
 * It reads "Sold out" (Carter, 4 Dec 2026), with no note about another
 * group's code, since there is no group to join.
 */
export function isTaken(tier: { name: string; spotsLeft: number | null; maxCapacity: number | null }): boolean {
  return (
    roomKeyFor(tier.name) === "PENTHOUSE" &&
    tier.maxCapacity !== null &&
    tier.maxCapacity > 0 &&
    tier.spotsLeft !== null &&
    tier.spotsLeft <= 0
  );
}
