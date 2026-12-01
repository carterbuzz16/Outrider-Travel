import { normalizeUsPhone } from "@/lib/phone";
import { isDeliverableEmail } from "@/lib/waitlist-signup";

/**
 * "Plan your trip": the custom-trip request form's fields, options and rules,
 * once (1 December 2026, when custom trips became a real offer beside the two
 * clubs: Carter, "Yes, the custom trips are a real offer").
 *
 * Imported by the browser (to answer inline, step by step) and by the server
 * action (app/(site)/plan/actions.ts, which is the one that decides, since
 * anything can be POSTed to it). The same arrangement as
 * lib/ambassador-application.ts, for the same reason: one function, so the form
 * never accepts what the server then refuses. The trip_requests table's CHECK
 * constraints (prisma/migrations/20261201120000_trip_requests) repeat the
 * option lists below; change one, change the other.
 *
 * Every stored value is plain ASCII (so it can be filtered on without thinking
 * about dashes) and every label is what a person reads.
 */

// ---- options --------------------------------------------------------------

export const GROUP_TYPES = [
  { value: "fraternity", label: "Fraternity" },
  { value: "sorority", label: "Sorority" },
  { value: "friends", label: "Friend group" },
  { value: "formal", label: "Formal or event" },
  { value: "senior", label: "Senior trip" },
  { value: "study-abroad", label: "Study abroad" },
  { value: "other", label: "Something else" },
] as const;
export type GroupType = (typeof GROUP_TYPES)[number]["value"];

/**
 * Ranges rather than a number box: one tap on a phone, and nobody has a head
 * count this early anyway. Four is the floor because the offer is for groups
 * of four or more (the brief: "friend groups (4+)").
 */
export const GROUP_SIZES = [
  { value: "4-9", label: "4–9" },
  { value: "10-19", label: "10–19" },
  { value: "20-49", label: "20–49" },
  { value: "50-99", label: "50–99" },
  { value: "100+", label: "100+" },
] as const;
export type GroupSize = (typeof GROUP_SIZES)[number]["value"];

/** "Trip vibe or priorities", pick any. */
export const VIBES = [
  { value: "ski", label: "Ski" },
  { value: "beach", label: "Beach" },
  { value: "city", label: "City" },
  { value: "golf", label: "Golf" },
  { value: "food-wine", label: "Food and wine" },
  { value: "formal-venue", label: "Formal or event venue" },
] as const;
export type Vibe = (typeof VIBES)[number]["value"];

/**
 * Per person, before flights. These are the visitor's budget buckets, not
 * Outrider's prices: nothing here says what a custom trip costs.
 */
export const BUDGETS = [
  { value: "under-1000", label: "Under $1,000" },
  { value: "1000-2000", label: "$1,000 to $2,000" },
  { value: "2000-3500", label: "$2,000 to $3,500" },
  { value: "3500-plus", label: "$3,500 or more" },
  { value: "not-sure", label: "Not sure yet" },
] as const;
export type Budget = (typeof BUDGETS)[number]["value"];

export const ROLES = [
  { value: "organizer", label: "Organizer" },
  { value: "social-chair", label: "Social chair" },
  { value: "president", label: "President" },
  { value: "other", label: "Other" },
] as const;
export type Role = (typeof ROLES)[number]["value"];

export const CONTACT_METHODS = [
  { value: "text", label: "Text" },
  { value: "email", label: "Email" },
  { value: "call", label: "Call" },
] as const;
export type ContactMethod = (typeof CONTACT_METHODS)[number]["value"];

/** Where a request is in the team's pipeline (/admin/leads). New ones are "new". */
export const LEAD_STATUSES = [
  { value: "new", label: "New" },
  { value: "contacted", label: "Contacted" },
  { value: "quoted", label: "Quoted" },
  { value: "booked", label: "Booked" },
  { value: "lost", label: "Lost" },
] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number]["value"];

// ---- the form's shape -------------------------------------------------------

export type TripRequestInput = {
  groupType: string;
  groupSize: string;
  school: string;
  organization: string;
  dateStart: string;
  dateEnd: string;
  datesFlexible: boolean;
  destinations: string;
  helpChoose: boolean;
  vibes: string[];
  budget: string;
  name: string;
  email: string;
  phone: string;
  role: string;
  contactMethod: string;
  notes: string;
};

export type TripRequestField = keyof TripRequestInput;
export type TripRequestErrors = Partial<Record<TripRequestField, string>>;

export const EMPTY_TRIP_REQUEST: TripRequestInput = {
  groupType: "",
  groupSize: "",
  school: "",
  organization: "",
  dateStart: "",
  dateEnd: "",
  datesFlexible: false,
  destinations: "",
  helpChoose: false,
  vibes: [],
  budget: "",
  name: "",
  email: "",
  phone: "",
  role: "",
  contactMethod: "",
  notes: "",
};

/**
 * The three steps, in order. Step one is the short one (the brief: "keep step
 * 1 short"): who you are, in three taps and a word. It is also what the home
 * page asks inline, so a visitor who answers it there arrives on /plan at step
 * two.
 */
export const STEPS: { title: string; fields: TripRequestField[] }[] = [
  { title: "Your group", fields: ["groupType", "groupSize", "school", "organization"] },
  {
    title: "The trip",
    fields: ["dateStart", "dateEnd", "datesFlexible", "destinations", "helpChoose", "vibes", "budget"],
  },
  { title: "How to reach you", fields: ["name", "email", "phone", "role", "contactMethod", "notes"] },
];

/** What validation hands back: every field checked, typed and trimmed. */
export type CleanTripRequest = {
  groupType: GroupType;
  groupSize: GroupSize;
  school: string;
  /** Chapter or organization. Optional: null when blank. */
  organization: string | null;
  /** YYYY-MM-DD, or null when the dates are flexible and none were given. */
  dateStart: string | null;
  dateEnd: string | null;
  datesFlexible: boolean;
  destinations: string | null;
  helpChoose: boolean;
  vibes: Vibe[];
  budget: Budget;
  name: string;
  /** Lowercased. */
  email: string;
  /** +1XXXXXXXXXX. Null only when they asked for email and left it blank. */
  phone: string | null;
  role: Role;
  contactMethod: ContactMethod;
  notes: string | null;
};

// Error copy lives here so the browser and the server say the same thing.
export const TRIP_REQUEST_ERRORS = {
  groupType: "Pick the kind of group.",
  groupSize: "Pick roughly how many of you.",
  school: "Enter your school.",
  text: "Keep it to letters, numbers and ordinary punctuation.",
  dateStart: "Pick a date, or tick that your dates are flexible.",
  dateInvalid: "Enter a real date.",
  datePast: "Pick a date from today on.",
  dateFar: "Pick a date in the next three years.",
  dateEnd: "The last date has to be on or after the first.",
  dateSpan: "Keep the range to a year or less.",
  destinations: "Tell us where, or tick that you want help choosing.",
  vibes: "Pick from the list.",
  budget: "Pick a budget, or Not sure yet.",
  name: "Enter your name.",
  nameChars: "Use letters, spaces, hyphens or apostrophes.",
  email: "Enter a valid email.",
  phone: "Enter a 10-digit US phone number, like 205 555 0123.",
  phoneNeeded: "Add a phone number so we can text or call you.",
  role: "Pick your role in the group.",
  contactMethod: "Pick how you want to hear from us.",
  notesLong: `Keep it under ${1000} characters.`,
  /** For anything that is not a field's fault. */
  failed: "Something went wrong. Try again in a moment.",
} as const;

export const NOTES_MAX = 1000;
const TEXT_MAX = 120;
const DESTINATIONS_MAX = 200;

// The waitlist's name rule (lib/waitlist-signup.ts): letters in any script and
// the punctuation real names carry, nothing else.
const NAME_PATTERN = new RegExp("^[\\p{L}\\p{M}][\\p{L}\\p{M} .'’\\-]*$", "u");
// Free text (school, chapter, places): only what has no business in a column
// that ends up in the team's email is refused, the ambassador form's rule.
const FREE_TEXT_FORBIDDEN = new RegExp("[<>\\u0000-\\u001f\\u007f]");
const HAS_WORD = new RegExp("[\\p{L}\\p{N}]", "u");
const NOTES_CONTROL = new RegExp("[\\u0000-\\u0009\\u000b-\\u001f\\u007f]", "g");
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

function clean(raw: unknown): string {
  return String(raw ?? "")
    .normalize("NFC")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanNotes(raw: unknown): string {
  return String(raw ?? "")
    .normalize("NFC")
    .replace(/\r\n?/g, "\n")
    .replace(NOTES_CONTROL, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function isOption<T extends string>(options: ReadonlyArray<{ value: T }>, value: unknown): value is T {
  return typeof value === "string" && options.some((option) => option.value === value);
}

export const isGroupType = (value: unknown): value is GroupType => isOption(GROUP_TYPES, value);
export const isGroupSize = (value: unknown): value is GroupSize => isOption(GROUP_SIZES, value);
export const isVibe = (value: unknown): value is Vibe => isOption(VIBES, value);
export const isBudget = (value: unknown): value is Budget => isOption(BUDGETS, value);
export const isRole = (value: unknown): value is Role => isOption(ROLES, value);
export const isContactMethod = (value: unknown): value is ContactMethod => isOption(CONTACT_METHODS, value);
export const isLeadStatus = (value: unknown): value is LeadStatus => isOption(LEAD_STATUSES, value);

function checkFreeText(value: string, max: number): string | undefined {
  if (value.length > max || FREE_TEXT_FORBIDDEN.test(value) || !HAS_WORD.test(value)) {
    return TRIP_REQUEST_ERRORS.text;
  }
  return undefined;
}

/** Days since 1970 for a YYYY-MM-DD that names a real day, else null. */
function dayNumber(value: string): number | null {
  const m = ISO_DATE.exec(value);
  if (!m) return null;
  const [year, month, day] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const ms = Date.UTC(year, month - 1, day);
  const date = new Date(ms);
  // Date.UTC rolls Feb 30 into March; a real day comes back unchanged.
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return Math.round(ms / 86_400_000);
}

/**
 * Checks every field and returns the clean request, or the error for each
 * field that is wrong. `now` is for the tests; the date rules are measured in
 * UTC days with one day of slack, so a visitor in Alabama late at night is not
 * told that "today" is in the past.
 */
export function validateTripRequest(
  raw: Partial<Record<TripRequestField, unknown>>,
  now: Date = new Date(),
): { ok: true; data: CleanTripRequest } | { ok: false; errors: TripRequestErrors } {
  const errors: TripRequestErrors = {};

  const groupType = raw.groupType;
  const groupSize = raw.groupSize;
  if (!isGroupType(groupType)) errors.groupType = TRIP_REQUEST_ERRORS.groupType;
  if (!isGroupSize(groupSize)) errors.groupSize = TRIP_REQUEST_ERRORS.groupSize;

  const school = clean(raw.school);
  if (!school) errors.school = TRIP_REQUEST_ERRORS.school;
  else {
    const e = checkFreeText(school, TEXT_MAX);
    if (e) errors.school = e;
  }
  const organization = clean(raw.organization);
  if (organization) {
    const e = checkFreeText(organization, TEXT_MAX);
    if (e) errors.organization = e;
  }

  // ---- dates
  const datesFlexible = raw.datesFlexible === true || raw.datesFlexible === "true" || raw.datesFlexible === "on";
  const dateStart = String(raw.dateStart ?? "").trim();
  const dateEnd = String(raw.dateEnd ?? "").trim();
  const today = Math.floor(now.getTime() / 86_400_000);
  const start = dateStart ? dayNumber(dateStart) : null;
  const end = dateEnd ? dayNumber(dateEnd) : null;
  if (!dateStart) {
    if (!datesFlexible) errors.dateStart = TRIP_REQUEST_ERRORS.dateStart;
  } else if (start === null) errors.dateStart = TRIP_REQUEST_ERRORS.dateInvalid;
  else if (start < today - 1) errors.dateStart = TRIP_REQUEST_ERRORS.datePast;
  else if (start > today + 3 * 366) errors.dateStart = TRIP_REQUEST_ERRORS.dateFar;
  if (dateEnd) {
    if (end === null) errors.dateEnd = TRIP_REQUEST_ERRORS.dateInvalid;
    else if (start !== null && end < start) errors.dateEnd = TRIP_REQUEST_ERRORS.dateEnd;
    else if (start !== null && end - start > 366) errors.dateEnd = TRIP_REQUEST_ERRORS.dateSpan;
    else if (start === null && !dateStart && end < today - 1) errors.dateEnd = TRIP_REQUEST_ERRORS.datePast;
  }

  // ---- where and what
  const helpChoose = raw.helpChoose === true || raw.helpChoose === "true" || raw.helpChoose === "on";
  const destinations = clean(raw.destinations);
  if (!destinations && !helpChoose) errors.destinations = TRIP_REQUEST_ERRORS.destinations;
  else if (destinations) {
    const e = checkFreeText(destinations, DESTINATIONS_MAX);
    if (e) errors.destinations = e;
  }

  const rawVibes = Array.isArray(raw.vibes) ? raw.vibes : [];
  if (rawVibes.length > VIBES.length || !rawVibes.every(isVibe)) errors.vibes = TRIP_REQUEST_ERRORS.vibes;
  // In the list's order, once each, whatever order they were ticked in.
  const vibes = VIBES.map((v) => v.value).filter((v) => rawVibes.includes(v));

  const budget = raw.budget;
  if (!isBudget(budget)) errors.budget = TRIP_REQUEST_ERRORS.budget;

  // ---- who
  const name = clean(raw.name);
  if (!name) errors.name = TRIP_REQUEST_ERRORS.name;
  else if (name.length > TEXT_MAX || !NAME_PATTERN.test(name)) errors.name = TRIP_REQUEST_ERRORS.nameChars;

  // Refused when too long, never cut down: a truncated address is a different one.
  const email = String(raw.email ?? "").trim().toLowerCase();
  if (!isDeliverableEmail(email)) errors.email = TRIP_REQUEST_ERRORS.email;

  const contactMethod = raw.contactMethod;
  if (!isContactMethod(contactMethod)) errors.contactMethod = TRIP_REQUEST_ERRORS.contactMethod;

  // Needed to text or call; optional only for someone who asked for email.
  const phoneTyped = String(raw.phone ?? "").trim();
  const phone = phoneTyped ? normalizeUsPhone(phoneTyped) : null;
  if (phoneTyped && !phone) errors.phone = TRIP_REQUEST_ERRORS.phone;
  else if (!phoneTyped && contactMethod !== "email") errors.phone = TRIP_REQUEST_ERRORS.phoneNeeded;

  const role = raw.role;
  if (!isRole(role)) errors.role = TRIP_REQUEST_ERRORS.role;

  const notes = cleanNotes(raw.notes);
  if (notes.length > NOTES_MAX) errors.notes = TRIP_REQUEST_ERRORS.notesLong;

  if (
    Object.keys(errors).length > 0 ||
    !isGroupType(groupType) ||
    !isGroupSize(groupSize) ||
    !isBudget(budget) ||
    !isRole(role) ||
    !isContactMethod(contactMethod)
  ) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    data: {
      groupType,
      groupSize,
      school,
      organization: organization || null,
      dateStart: dateStart || null,
      dateEnd: dateEnd || null,
      datesFlexible,
      destinations: destinations || null,
      helpChoose,
      vibes,
      budget,
      name,
      email,
      phone,
      role,
      contactMethod,
      notes: notes || null,
    },
  };
}

/** The errors that belong to one step (0, 1 or 2), for the form's Continue. */
export function stepErrors(step: number, errors: TripRequestErrors): TripRequestErrors {
  const fields = STEPS[step]?.fields ?? [];
  const out: TripRequestErrors = {};
  for (const field of fields) if (errors[field]) out[field] = errors[field];
  return out;
}

/** The first step with an error, or -1. */
export function firstStepWithErrors(errors: TripRequestErrors): number {
  return STEPS.findIndex((step) => step.fields.some((field) => errors[field]));
}

// ---- prefill ------------------------------------------------------------------

/**
 * What a link can fill in before the visitor touches the form: /plan?type=sorority
 * from a use-case page, ?idea=napa-valley from a trip idea, and ?type=&size=&school=
 * from the home page's first step. Anything that is not a valid answer is
 * dropped, never repaired, so a hand-edited link can only ever pre-select a
 * real option.
 *
 * These parameter names are a contract with every "Plan this trip" link
 * (planHref below), so build links with planHref rather than by hand.
 */
export type PlanPrefill = {
  groupType?: GroupType;
  groupSize?: GroupSize;
  school?: string;
  vibes?: Vibe[];
  /** A slug in lib/trip-ideas.ts; checked against that list by the caller. */
  idea?: string;
};

type Params = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export const IDEA_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function parsePlanPrefill(params: Params): PlanPrefill {
  const out: PlanPrefill = {};
  const type = first(params.type);
  if (isGroupType(type)) out.groupType = type;
  const size = first(params.size);
  if (isGroupSize(size)) out.groupSize = size;
  const school = clean(first(params.school));
  if (school && !checkFreeText(school, TEXT_MAX)) out.school = school;
  const vibe = first(params.vibe);
  if (vibe) {
    const vibes = vibe.split(",").filter(isVibe);
    if (vibes.length > 0) out.vibes = VIBES.map((v) => v.value).filter((v) => vibes.includes(v));
  }
  const idea = first(params.idea);
  if (idea && idea.length <= 60 && IDEA_SLUG.test(idea)) out.idea = idea;
  return out;
}

/** True when a prefill already answers all of step one, so /plan opens on step two. */
export function prefillCompletesStepOne(prefill: PlanPrefill): boolean {
  return Boolean(prefill.groupType && prefill.groupSize && prefill.school);
}

/** The link to /plan that pre-fills these answers. */
export function planHref(prefill: PlanPrefill = {}, hash = ""): string {
  const params = new URLSearchParams();
  if (prefill.groupType) params.set("type", prefill.groupType);
  if (prefill.groupSize) params.set("size", prefill.groupSize);
  if (prefill.school) params.set("school", prefill.school);
  if (prefill.vibes && prefill.vibes.length > 0) params.set("vibe", prefill.vibes.join(","));
  if (prefill.idea) params.set("idea", prefill.idea);
  const query = params.toString();
  return `/plan${query ? `?${query}` : ""}${hash}`;
}

// ---- labels -------------------------------------------------------------------

function labelFrom<T extends string>(options: ReadonlyArray<{ value: T; label: string }>, value: string): string {
  return options.find((option) => option.value === value)?.label ?? value;
}

export const groupTypeLabel = (v: string) => labelFrom(GROUP_TYPES, v);
export const groupSizeLabel = (v: string) => labelFrom(GROUP_SIZES, v);
export const vibeLabel = (v: string) => labelFrom(VIBES, v);
export const budgetLabel = (v: string) => labelFrom(BUDGETS, v);
export const roleLabel = (v: string) => labelFrom(ROLES, v);
export const contactMethodLabel = (v: string) => labelFrom(CONTACT_METHODS, v);
export const leadStatusLabel = (v: string) => labelFrom(LEAD_STATUSES, v);

/** "Mar 8, 2027", from a stored YYYY-MM-DD, without the time zone moving the day. */
export function formatRequestDate(value: string): string {
  const day = dayNumber(value);
  if (day === null) return value;
  return new Date(day * 86_400_000).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** "Mar 8, 2027 to Mar 12, 2027 (flexible)", for the email and the admin list. */
export function datesSummary(req: { dateStart: string | null; dateEnd: string | null; datesFlexible: boolean }): string {
  const parts: string[] = [];
  if (req.dateStart) parts.push(formatRequestDate(req.dateStart));
  if (req.dateEnd) parts.push(`to ${formatRequestDate(req.dateEnd)}`);
  if (parts.length === 0) return "Flexible, none given";
  return `${parts.join(" ")}${req.datesFlexible ? " (flexible)" : ""}`;
}
