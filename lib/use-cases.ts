import type { GroupType, Vibe } from "@/lib/trip-request";
import type { Pending } from "@/lib/todo";

/**
 * The /plan/[useCase] pages (1 December 2026): one page per kind of group
 * Outrider plans custom trips for, each built to answer the question someone
 * types into a search box or asks an assistant ("who plans sorority trips",
 * "how do I plan a fraternity formal trip"). So each opens with `answer`, one
 * sentence that names Outrider and says what it does for that group and stands
 * on its own when quoted, then short sections, then the trip ideas that suit it.
 *
 * Facts true of every custom trip (the steps, the group size, pricing) live in
 * lib/custom-trips.ts and are rendered from there, not restated per page. A
 * fact only Carter can supply is `null` with a TODO(carter) note (lib/todo.ts).
 *
 * To add a use case: add an entry here. The slug is its URL (/plan/<slug>), and
 * the sitemap and llms.txt read this list.
 */

export type UseCaseQuestion = { q: string; a: Pending<string> };

export type UseCase = {
  /** /plan/<slug>. */
  slug: string;
  /** The answer /plan's first question is pre-filled with. Null where no one type fits (spring break). */
  groupType: GroupType | null;
  /** Pre-ticked on /plan. */
  vibes?: Vibe[];
  /** Short name, for links between pages. */
  label: string;
  /** Who the page is for, for ServiceSchema's audience. */
  audience: string;
  /** Tab and share title. The layout adds " | Outrider"; keep this under 48 characters. */
  title: string;
  /** Search result description, under 160 characters. */
  description: string;
  /** The H1, set in display capitals. Short. */
  h1: string;
  /** One sentence that answers the page's question on its own. */
  answer: string;
  /** Who it's for, a couple of short paragraphs. */
  whoFor: string[];
  /** The kinds of trip this group usually takes, one short line each. */
  tripKinds: string[];
  /** Questions specific to this group. Shared ones are in CUSTOM_TRIP_FAQ. */
  faqs: UseCaseQuestion[];
  /** Slugs in lib/trip-ideas.ts, in the order shown. */
  ideas: string[];
};

export const USE_CASES: UseCase[] = [
  {
    slug: "fraternity-trips",
    groupType: "fraternity",
    label: "Fraternity trips",
    audience: "College fraternity chapters",
    title: "Fraternity trips, planned for your chapter",
    description:
      "Outrider plans custom trips for fraternity chapters: ski weekends, golf trips, formals and spring breaks, built around your dates and budget.",
    h1: "Fraternity trips",
    answer:
      "Outrider plans custom trips for fraternity chapters: tell us how many brothers, when and roughly where, and we come back with a plan and a price for the group.",
    whoFor: [
      "A chapter that wants a real trip together and does not want the social chair spending a semester on spreadsheets.",
      "Twelve brothers or the whole house. We plan for the number you give us.",
    ],
    tripKinds: [
      "A ski weekend in the winter",
      "A golf trip somewhere warm",
      "A formal in a city worth flying to",
      "Spring break, or a last trip for the seniors",
    ],
    faqs: [
      {
        q: "Can Outrider plan a trip for a whole fraternity chapter?",
        a: "Yes. We plan for groups of four or more, up to a whole chapter. Tell us roughly how many on the form.",
      },
      {
        q: "Does Outrider plan fraternity formals?",
        a: "Yes. A formal weekend has its own page, Formals, and you can pick Formal or event on the form.",
      },
      {
        q: "Does each member pay their own share on a custom fraternity trip?",
        // TODO(carter): on a custom trip, does each person pay their own share or does the chapter pay one bill?
        a: null,
      },
    ],
    ideas: ["park-city-ski-weekend", "scottsdale-golf-weekend", "nashville-weekend", "new-orleans-weekend", "cabo-senior-trip"],
  },
  {
    slug: "sorority-trips",
    groupType: "sorority",
    label: "Sorority trips",
    audience: "College sorority chapters",
    title: "Sorority trips, planned for your chapter",
    description:
      "Outrider plans custom trips for sorority chapters: beach weekends, city trips, formals and spring breaks, built around your dates and budget.",
    h1: "Sorority trips",
    answer:
      "Outrider plans custom trips for sorority chapters: tell us how many sisters, when and roughly where, and we come back with a plan and a price for the group.",
    whoFor: [
      "A chapter, a pledge class or a group of officers who want a trip together that someone else plans properly.",
      "Small group or full chapter. We plan for the number you give us.",
    ],
    tripKinds: [
      "A beach weekend before or after the semester",
      "A city weekend with good tables every night",
      "A formal somewhere worth dressing up for",
      "Spring break, or a last trip for the seniors",
    ],
    faqs: [
      {
        q: "Can Outrider plan a trip for a whole sorority chapter?",
        a: "Yes. We plan for groups of four or more, up to a whole chapter. Tell us roughly how many on the form.",
      },
      {
        q: "Does Outrider plan sorority formals?",
        a: "Yes. A formal weekend has its own page, Formals, and you can pick Formal or event on the form.",
      },
      {
        q: "Who does Outrider deal with when planning a sorority trip?",
        a: "Whoever sends the form, whether that is the social chair, the president or someone else. You tell us how you want to hear from us: text, email or a call.",
      },
    ],
    ideas: ["nashville-weekend", "charleston-formal-weekend", "30a-beach-weekend", "napa-valley-weekend", "park-city-ski-weekend"],
  },
  {
    slug: "formals",
    groupType: "formal",
    vibes: ["formal-venue"],
    label: "Formals",
    audience: "Fraternity and sorority chapters planning a formal",
    title: "Formal trips for fraternities and sororities",
    description:
      "Outrider plans formal weekends for fraternity and sorority chapters: the city, the stay, and the dinner and dance at the center of the weekend.",
    h1: "Formals",
    answer:
      "Outrider plans formal weekends for fraternity and sorority chapters: we find the city, plan the stay and build the weekend around the formal itself, to your dates and budget.",
    whoFor: [
      "A chapter taking its formal out of town: a city weekend with the dance on the Saturday night, or a few days at the beach or in wine country around it.",
      "Formal chairs, social chairs and presidents who want the night to go right without running it themselves.",
    ],
    tripKinds: [
      "A city weekend with the formal on Saturday",
      "Wine country, with one dressed-up dinner",
      "A beach formal at the end of the year",
    ],
    faqs: [
      {
        q: "Does Outrider find the venue for a formal?",
        // TODO(carter): what Outrider arranges for the formal night itself (venue, dinner, music, transport).
        a: null,
      },
      {
        q: "How far ahead should a chapter book a formal trip?",
        // TODO(carter): lead time for a formal weekend.
        a: null,
      },
    ],
    ideas: ["charleston-formal-weekend", "nashville-weekend", "napa-valley-weekend"],
  },
  {
    slug: "friend-group-trips",
    groupType: "friends",
    label: "Friend group trips",
    audience: "College friend groups of four or more",
    title: "Friend group trips for college students",
    description:
      "Outrider plans custom trips for college friend groups of four or more: ski, beach, city or wine country, built around your dates and budget.",
    h1: "Friend group trips",
    answer:
      "Outrider plans custom trips for college friend groups of four or more: tell us who is coming, when and what you are into, and we come back with a plan and a price.",
    whoFor: [
      "Four or more friends who want a real trip together, not a group chat that never books anything.",
      "Someone has to start it. Send the form and we take it from there.",
    ],
    tripKinds: [
      "A ski weekend",
      "A beach week",
      "A city with good food",
      "Somewhere none of you has been",
    ],
    faqs: [
      {
        q: "What is the smallest group Outrider plans a trip for?",
        a: "Four people. The form takes groups from four to a hundred and more.",
      },
      {
        q: "Can Outrider plan a friend group trip if we do not know where to go?",
        a: "Yes. Tick “Help us choose” on the form and tell us what the group likes. We suggest places that fit your dates and budget.",
      },
    ],
    ideas: ["park-city-ski-weekend", "30a-beach-weekend", "new-orleans-weekend", "napa-valley-weekend", "lisbon-study-abroad-weekend"],
  },
  {
    slug: "senior-trips",
    groupType: "senior",
    label: "Senior trips",
    audience: "College seniors",
    title: "Senior trips for college seniors",
    description:
      "Outrider plans senior trips for college seniors: one last trip with your friends before graduation, built around your dates and budget.",
    h1: "Senior trips",
    answer:
      "Outrider plans senior trips for college seniors: one last trip with the people you started with, planned around your dates and budget before everyone moves to different cities.",
    whoFor: [
      "Seniors who want one more trip together before graduation scatters everyone.",
      "A friend group, a pledge class or a whole senior class of a chapter.",
    ],
    tripKinds: [
      "A beach trip after the last exam",
      "A city weekend in the spring",
      "Somewhere farther, with a passport",
    ],
    faqs: [
      {
        q: "When do college seniors usually take a senior trip?",
        a: "Usually between the last exam and graduation, or the week after. Put your dates on the form and tick flexible if they can move.",
      },
      {
        q: "Can parents help pay for a senior trip?",
        // TODO(carter): whether a parent can pay for a traveler's share, and how.
        a: null,
      },
    ],
    ideas: ["cabo-senior-trip", "nashville-weekend", "scottsdale-golf-weekend", "napa-valley-weekend"],
  },
  {
    slug: "spring-break",
    groupType: null,
    vibes: ["beach"],
    label: "Spring break",
    audience: "College students planning spring break",
    title: "Spring break trips for college groups",
    description:
      "Outrider runs the all-inclusive Outrider Beach Club at Zemi Miches in March 2027, and plans custom spring breaks for groups who want another place or week.",
    h1: "Spring break",
    answer:
      "Outrider runs its own all-inclusive spring break, the Outrider Beach Club at Zemi Miches in the Dominican Republic, and plans custom spring breaks for groups who want a different place, a different week or more room.",
    whoFor: [
      "For most groups the Beach Club is the answer: our own week, already planned, at a brand new resort an hour and a half up the coast from Punta Cana.",
      "Plan a custom spring break when your break falls on another week, you want somewhere else, or your group is bigger than one Beach Club week holds.",
    ],
    tripKinds: [
      "A beach week somewhere other than Punta Cana",
      "A spring break on a week the Beach Club does not run",
      "A whole chapter going together",
    ],
    faqs: [
      {
        q: "What is the Outrider Beach Club?",
        a: "Outrider's own spring break: four nights, all-inclusive, at Zemi Miches, a Curio Collection by Hilton resort in Miches, Dominican Republic. The spring break page has the weeks and the price.",
      },
      {
        q: "Can Outrider plan a spring break somewhere other than Punta Cana?",
        a: "Yes. That is a custom trip. Send the form with your week, your group and where you are thinking, and we come back with a plan and a quote.",
      },
    ],
    ideas: ["cabo-senior-trip", "30a-beach-weekend", "scottsdale-golf-weekend"],
  },
];

export function findUseCase(slug: string | null | undefined): UseCase | undefined {
  if (!slug) return undefined;
  return USE_CASES.find((useCase) => useCase.slug === slug);
}

/** The use-case page for a kind of group, if there is one (study abroad has none). */
export function pageForGroupType(groupType: GroupType): UseCase | undefined {
  return USE_CASES.find((useCase) => useCase.groupType === groupType);
}
