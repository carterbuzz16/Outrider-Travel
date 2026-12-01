import { CONTACT } from "@/lib/site-content";
import type { Pending } from "@/lib/todo";

/**
 * Custom trips (1 December 2026): what holds for every trip Outrider plans for
 * a group, as opposed to the two club trips. Read by /plan/how-it-works, every
 * /plan/[useCase] page and the "Planning a custom trip" group on /faq, so a
 * fact is written once here and cannot say two things in two places.
 *
 * What is known and written: the form (lib/trip-request.ts) takes groups of four
 * or more, asks how to reach them, and offers "Help us choose"; the team replies
 * on the promise already on the site (CONTACT.responseTime); then a
 * conversation, then a plan and a quote (the lead pipeline's own statuses,
 * contacted and quoted). Everything about money, insurance and who travels with
 * the group is Carter's to supply, so it is `null` with a TODO(carter) note
 * (lib/todo.ts), shown as a marker on previews and left out on the live site.
 *
 * Club-trip facts (the $100 deposit, installments, the team on site) are NOT
 * custom-trip facts until Carter says so. Do not copy them in here.
 */

export type PlanningStep = { title: string; body: Pending<string> };

/** How planning works, in order. The first four are what the pipeline already does. */
export const PLANNING_STEPS: PlanningStep[] = [
  {
    title: "Tell us about your group",
    body: "Who is going, roughly how many, when, where and the budget. Three short steps on the form.",
  },
  {
    title: "We get back to you",
    body: `${CONTACT.responseTime} By text, email or a call, whichever you picked.`,
  },
  {
    title: "We talk it through",
    body: "Dates, places, the budget, and what the group actually wants from the trip.",
  },
  {
    title: "You get a plan and a quote",
    body: "One plan for the whole trip and one price for it, for the group to decide on.",
  },
  {
    title: "You book",
    // TODO(carter): how a custom trip is booked and paid for (deposit, payment plan, who pays: one organizer or each person).
    body: null,
  },
  {
    title: "You go",
    // TODO(carter): what happens on a custom trip itself (is someone from Outrider there, as on the club trips?).
    body: null,
  },
];

/**
 * What Outrider does for a custom group, in one line that is true of any trip
 * planned for a group. The specific inclusions (transport, an Outrider host,
 * activities, insurance) are WHAT_WE_HANDLE below.
 */
export const PLANNING_LINE =
  "We plan the place, the stay and the days around your dates and your budget, and put it in one plan with one price.";

// TODO(carter): the list of what a custom trip includes as standard (lodging, ground transport, activities, an Outrider host on the trip, anything else).
export const WHAT_WE_HANDLE: Pending<string[]> = null;

// TODO(carter): how custom trips are priced (a per-person quote? a planning fee? what moves the number?).
export const PRICING_APPROACH: Pending<string> = null;

/** The form's floor (GROUP_SIZES in lib/trip-request.ts starts at 4). */
export const GROUP_SIZE_LINE =
  "Four people or more, up to a whole chapter. Tell us roughly how many on the form and we plan for that number.";

export type CustomTripQuestion = { q: string; a: Pending<string> };

/**
 * "Planning a custom trip", on /faq and in part on the /plan pages. Each
 * question names custom trips, because FAQPage markup lists every question on
 * the page together and each one has to stand alone in a search result.
 */
export const CUSTOM_TRIP_FAQ: CustomTripQuestion[] = [
  {
    q: "What happens after I send a custom trip request?",
    a: `${CONTACT.responseTime} We reach you the way you asked, by text, email or a call, and talk through the trip. Then we send a plan and a quote.`,
  },
  {
    q: "How big a group can Outrider plan a custom trip for?",
    a: GROUP_SIZE_LINE,
  },
  {
    q: "Can Outrider help us choose where to go?",
    a: "Yes. Tick “Help us choose” on the form, tell us what the group likes and the budget, and we suggest places that fit. The trip ideas page has a few to start from.",
  },
  {
    q: "Is there a planning fee for a custom trip?",
    // TODO(carter): planning fee, yes or no, and how much.
    a: null,
  },
  {
    q: "How much is the deposit on a custom trip?",
    // TODO(carter): the deposit on a custom trip, and when it is due.
    a: null,
  },
  {
    q: "Can a custom trip be paid in installments?",
    // TODO(carter): payment plans for custom trips, and whether each person pays their own share.
    a: null,
  },
  {
    q: "Is travel insurance included on a custom trip?",
    // TODO(carter): travel insurance on custom trips (included, offered as an add-on, or not offered).
    a: null,
  },
  {
    q: "How far ahead should we start planning a custom trip?",
    // TODO(carter): how far ahead to ask, e.g. by trip type (a formal, spring break, a ski weekend).
    a: null,
  },
];
