import { AMBASSADOR, CONTACT, HOME, LEGAL_NAME, PLAN } from "@/lib/site-content";
import { CUSTOM_TRIP_FAQ, GROUP_SIZE_LINE, PLANNING_LINE, PLANNING_STEPS } from "@/lib/custom-trips";
import { TRIP_IDEAS } from "@/lib/trip-ideas";
import { USE_CASES } from "@/lib/use-cases";
import { SKI, SPRING_BREAK_LINE } from "@/lib/trip-lines";
import { FREE_TRIP_GOAL } from "@/lib/ambassador-program";

/**
 * /llms.txt and /llms-full.txt (1 December 2026): Outrider in plain language
 * for AI assistants and answer engines, in the llms.txt layout (an H1, a
 * one-paragraph summary in a blockquote, then sections of links). Built from
 * the same content the pages render, so it cannot promise something the site
 * does not, and it changes when they do.
 *
 * Honest about its reach: llms.txt is a proposal. On 1 December 2026 Google
 * said Search does not use it, and OpenAI, Anthropic and Perplexity had said
 * nothing either way. It costs nothing, and an assistant that fetches it gets a
 * clean summary. The work that matters for AI answers is the server-rendered
 * pages, their opening sentences and their JSON-LD.
 *
 * Pure: the route handlers pass in the live dates and prices.
 */

export type ClubFacts = {
  /** "Jan 4–8, 2027", or "Mar 8–12 or Mar 15–19, 2027". Null when nothing is on sale. */
  dates: string | null;
  /** Lowest price per person, in dollars. Null when nothing is on sale. */
  priceFrom: number | null;
};

export type LlmsInput = { siteUrl: string; ski: ClubFacts; spring: ClubFacts };

const price = (amount: number) => `$${Math.round(amount).toLocaleString("en-US")}`;

/** "Private rides from Montrose" to "private rides from Montrose": the first letter only, so place names keep theirs. */
const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

function summary(): string {
  return (
    `Outrider plans group trips for college students. It runs its own small-group club trips, ` +
    `the ${SKI.club} in ${SKI.place}, Colorado, and the ${SPRING_BREAK_LINE.club}, an all-inclusive spring break at Zemi Miches in the Dominican Republic, ` +
    `and plans custom trips for fraternities, sororities, formals, senior trips, study-abroad weekends and friend groups of four or more.`
  );
}

function skiLine({ dates, priceFrom }: ClubFacts): string {
  const [first, second] = HOME.trips.ski.lines;
  const parts = [`${HOME.trips.ski.stay}.`, `Includes ${lowerFirst(first)}, and ${lowerFirst(second)}.`];
  if (dates) parts.push(`${dates}.`);
  if (priceFrom !== null) parts.push(`From ${price(priceFrom)} per person.`);
  return parts.join(" ");
}

function springLine({ dates, priceFrom }: ClubFacts): string {
  // "All-inclusive" beside every price (AGENTS.md). Nothing about drinks.
  const [where, transfers] = HOME.trips.springBreak.lines;
  const parts = [`${HOME.trips.springBreak.stay}, ${lowerFirst(where)} from Punta Cana.`, `Includes ${lowerFirst(transfers)}.`];
  if (dates) parts.push(`${dates}.`);
  if (priceFrom !== null) parts.push(`From ${price(priceFrom)} per person, all-inclusive. $100 down holds a spot.`);
  return parts.join(" ");
}

function contactLines(): string[] {
  return [
    `${LEGAL_NAME} is based in ${CONTACT.base}.`,
    `Email ${CONTACT.email}. ${CONTACT.responseTime}`,
    `Instagram: ${CONTACT.instagramHandle} (${CONTACT.instagram})`,
    ...(CONTACT.linkedin ? [`LinkedIn: ${CONTACT.linkedin}`] : []),
  ];
}

export function llmsText({ siteUrl, ski, spring }: LlmsInput): string {
  const u = (path: string) => `${siteUrl}${path}`;
  const lines = [
    "# Outrider",
    "",
    `> ${summary()}`,
    "",
    ...contactLines(),
    "",
    "## Plan a custom trip",
    "",
    `- [Plan your trip](${u("/plan")}): ${PLAN.answer} The request form takes three short steps: the group, the trip, how to reach you.`,
    `- [How planning works](${u("/plan/how-it-works")}): ${PLANNING_LINE}`,
    ...USE_CASES.map((useCase) => `- [${useCase.label}](${u(`/plan/${useCase.slug}`)}): ${useCase.answer}`),
    `- [Trip ideas](${u("/ideas")}): examples of custom trips Outrider can plan, each a starting point for a request.`,
    "",
    "## Club trips",
    "",
    `- [${SKI.club}, ${SKI.place}](${u(SKI.path)}): ${skiLine(ski)}`,
    `- [${SPRING_BREAK_LINE.club}, spring break](${u(SPRING_BREAK_LINE.path)}): ${springLine(spring)}`,
    `- [All club trips](${u("/trips")})`,
    "",
    "## Ambassadors",
    "",
    `- [Become an ambassador](${u("/ambassador")}): college students who bring their friends. ${AMBASSADOR.get(FREE_TRIP_GOAL)[0].line}`,
    "",
    "## Optional",
    "",
    `- [Full version of this file](${u("/llms-full.txt")})`,
    `- [FAQ](${u("/faq")})`,
    `- [About Outrider](${u("/about")})`,
    `- [Campuses](${u("/campuses")})`,
    `- [Contact](${u("/contact")})`,
    `- [Terms](${u("/terms")})`,
    `- [Privacy](${u("/privacy")})`,
  ];
  return `${lines.join("\n")}\n`;
}

/** Everything in llms.txt, and the substance behind each link, for an assistant that wants it in one fetch. */
export function llmsFullText(input: LlmsInput): string {
  const { siteUrl } = input;
  const u = (path: string) => `${siteUrl}${path}`;
  const written = <T extends { a: string | null }>(items: T[]) => items.filter((item) => item.a !== null);

  const out: string[] = [llmsText(input).trimEnd(), "", "---", ""];

  out.push("## How a custom trip is planned", "");
  PLANNING_STEPS.forEach((step, index) => {
    if (step.body !== null) out.push(`${index + 1}. ${step.title}. ${step.body}`);
  });
  out.push("", `Group size: ${GROUP_SIZE_LINE}`, "");

  const faq = written(CUSTOM_TRIP_FAQ);
  if (faq.length > 0) {
    out.push("## Custom trip questions", "");
    for (const item of faq) out.push(`Q: ${item.q}`, `A: ${item.a}`, "");
  }

  for (const useCase of USE_CASES) {
    out.push(`## ${useCase.label}`, "", `Page: ${u(`/plan/${useCase.slug}`)}`, "", useCase.answer, "");
    out.push(...useCase.whoFor, "");
    out.push("Trips we plan:", ...useCase.tripKinds.map((kind) => `- ${kind}`), "");
    for (const item of written(useCase.faqs)) out.push(`Q: ${item.q}`, `A: ${item.a}`, "");
  }

  out.push("## Trip ideas", "", "Examples of custom trips. None is a scheduled departure; each is planned to a group's own dates and budget.", "");
  for (const idea of TRIP_IDEAS) {
    out.push(`### ${idea.name}`, "", `Page: ${u(`/ideas/${idea.slug}`)}`, `Where: ${idea.place}. When: ${idea.season}. Length: ${idea.length}.`, "", idea.summary, "", ...idea.body, "");
    if (idea.itinerary) out.push(...idea.itinerary.map((day) => `- ${day.day}: ${day.plan}`), "");
    if (idea.fromPrice !== null) out.push(`From ${price(idea.fromPrice)} per person.`, "");
  }

  out.push("## Ambassadors", "", `Page: ${u("/ambassador")}`, "");
  for (const item of AMBASSADOR.get(FREE_TRIP_GOAL)) out.push(`- ${item.label}: ${item.line}`);
  out.push("");

  return `${out.join("\n").replace(/\n{3,}/g, "\n\n").trimEnd()}\n`;
}
