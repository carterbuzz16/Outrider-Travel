import { normalizeUsPhone } from "@/lib/phone";
import { isDeliverableEmail } from "@/lib/waitlist-signup";

/**
 * "Plan your trip": the custom-trip request form's fields, options and rules,
 * once (1 December 2026, when custom trips became a real offer beside the two
 * clubs: Carter, "Yes, the custom trips are a real offer").
 *
 * One short form since 4 December 2026. It began as three steps (the group,
 * the trip, how to reach you, with budget, role, vibes and date pickers), but
 * the page exists to turn Instagram traffic into someone Carter can text or
 * call within the hour, so it now asks only what that call needs and requires
 * only a way to make it: name, phone and email. Everything else is optional
 * and free text, because nobody this early knows their dates to the day, and
 * the call is where the rest gets asked.
 *
 * Imported by the browser (to answer inline) and by the server action
 * (app/(site)/plan/actions.ts, which is the one that decides, since anything
 * can be POSTed to it). One function, so the form never accepts what the
 * server then refuses. The trip_requests table's CHECK constraints
 * (prisma/migrations/20261201120000_trip_requests) repeat GROUP_SIZES and
 * LEAD_STATUSES; change one, change the other.
 */

// ---- options --------------------------------------------------------------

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

/**
 * Where a request is in Carter's pipeline (/admin/leads). New ones are "new".
 * Carter's four (4 December 2026): new, contacted, booked, dead.
 */
export const LEAD_STATUSES = [
  { value: "new", label: "New" },
  { value: "contacted", label: "Contacted" },
  { value: "booked", label: "Booked" },
  { value: "dead", label: "Dead" },
] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number]["value"];

/*
 * Who a page is for, and what a trip idea is like. The form no longer asks
 * either (4 December 2026); they describe the use-case pages (lib/use-cases.ts)
 * and the trip ideas (lib/trip-ideas.ts), which still use these words.
 */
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

export const VIBES = [
  { value: "ski", label: "Ski" },
  { value: "beach", label: "Beach" },
  { value: "city", label: "City" },
  { value: "golf", label: "Golf" },
  { value: "food-wine", label: "Food and wine" },
  { value: "formal-venue", label: "Formal or event venue" },
] as const;
export type Vibe = (typeof VIBES)[number]["value"];

// ---- the form's shape -------------------------------------------------------

/** The form's fields, in the order the page asks them. */
export type TripRequestInput = {
  destinations: string;
  dates: string;
  groupSize: string;
  organization: string;
  name: string;
  phone: string;
  email: string;
  notes: string;
};

export type TripRequestField = keyof TripRequestInput;
export type TripRequestErrors = Partial<Record<TripRequestField, string>>;

export const FIELD_ORDER: TripRequestField[] = [
  "destinations",
  "dates",
  "groupSize",
  "organization",
  "name",
  "phone",
  "email",
  "notes",
];

export const EMPTY_TRIP_REQUEST: TripRequestInput = {
  destinations: "",
  dates: "",
  groupSize: "",
  organization: "",
  name: "",
  phone: "",
  email: "",
  notes: "",
};

/** What validation hands back: every field checked, typed and trimmed. */
export type CleanTripRequest = {
  /** A place, a few, or "not sure". Null when blank. */
  destinations: string | null;
  /** Rough dates as typed ("spring break", "a weekend in April"). Null when blank. */
  dates: string | null;
  groupSize: GroupSize | null;
  /** School, chapter, club or company. Null when blank. */
  organization: string | null;
  name: string;
  /** E.164: +1XXXXXXXXXX for US numbers, +<country><number> otherwise. */
  phone: string;
  /** Lowercased. */
  email: string;
  notes: string | null;
};

// Error copy lives here so the browser and the server say the same thing.
export const TRIP_REQUEST_ERRORS = {
  groupSize: "Pick roughly how many of you.",
  text: "Keep it to letters, numbers and ordinary punctuation.",
  name: "Enter your name.",
  nameChars: "Use letters, spaces, hyphens or apostrophes.",
  phone: "Add your phone number.",
  phoneInvalid: "Enter a 10-digit number, like 205 555 0123, or start with + for one outside the US.",
  email: "Enter a valid email.",
  notesLong: `Keep it under ${1000} characters.`,
  /** For anything that is not a field's fault. */
  failed: "Something went wrong. Try again in a moment.",
} as const;

export const NOTES_MAX = 1000;
export const TEXT_MAX = 120;
export const DESTINATIONS_MAX = 200;

// The waitlist's name rule (lib/waitlist-signup.ts): letters in any script and
// the punctuation real names carry, nothing else.
const NAME_PATTERN = new RegExp("^[\\p{L}\\p{M}][\\p{L}\\p{M} .'’\\-]*$", "u");
// Free text (group, dates, places): only what has no business in a column
// that ends up in the team's email is refused, the ambassador form's rule.
const FREE_TEXT_FORBIDDEN = new RegExp("[<>\\u0000-\\u001f\\u007f]");
const HAS_WORD = new RegExp("[\\p{L}\\p{N}]", "u");
const NOTES_CONTROL = new RegExp("[\\u0000-\\u0009\\u000b-\\u001f\\u007f]", "g");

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
export const isLeadStatus = (value: unknown): value is LeadStatus => isOption(LEAD_STATUSES, value);

function checkFreeText(value: string, max: number): string | undefined {
  if (value.length > max || FREE_TEXT_FORBIDDEN.test(value) || !HAS_WORD.test(value)) {
    return TRIP_REQUEST_ERRORS.text;
  }
  return undefined;
}

/**
 * A number Carter can text or call from his iPhone, as E.164, or null.
 *
 * US numbers are checked properly (lib/phone.ts): that is nearly every
 * student. A number written with a + and a country code other than 1 is taken
 * on its digits alone (8 to 15 of them, E.164's range), so an international
 * student is never turned away by a form that only knows the US plan.
 */
export function normalizeLeadPhone(raw: string): string | null {
  const value = String(raw ?? "").trim();
  if (!value || value.length > 30) return null;
  const us = normalizeUsPhone(value);
  if (us) return us;
  if (!/^\+[\d\s().\-]+$/.test(value)) return null;
  const digits = value.replace(/\D/g, "");
  if (digits.startsWith("1") || digits.startsWith("0")) return null;
  if (digits.length < 8 || digits.length > 15) return null;
  return `+${digits}`;
}

/** Checks every field and returns the clean request, or the error for each field that is wrong. */
export function validateTripRequest(
  raw: Partial<Record<TripRequestField, unknown>>,
): { ok: true; data: CleanTripRequest } | { ok: false; errors: TripRequestErrors } {
  const errors: TripRequestErrors = {};

  // ---- the trip, all optional
  const destinations = clean(raw.destinations);
  if (destinations) {
    const e = checkFreeText(destinations, DESTINATIONS_MAX);
    if (e) errors.destinations = e;
  }
  const dates = clean(raw.dates);
  if (dates) {
    const e = checkFreeText(dates, TEXT_MAX);
    if (e) errors.dates = e;
  }
  const groupSizeRaw = typeof raw.groupSize === "string" ? raw.groupSize : "";
  if (groupSizeRaw && !isGroupSize(groupSizeRaw)) errors.groupSize = TRIP_REQUEST_ERRORS.groupSize;
  const groupSize = isGroupSize(groupSizeRaw) ? groupSizeRaw : null;
  const organization = clean(raw.organization);
  if (organization) {
    const e = checkFreeText(organization, TEXT_MAX);
    if (e) errors.organization = e;
  }

  // ---- who, the three that are required
  const name = clean(raw.name);
  if (!name) errors.name = TRIP_REQUEST_ERRORS.name;
  else if (name.length > TEXT_MAX || !NAME_PATTERN.test(name)) errors.name = TRIP_REQUEST_ERRORS.nameChars;

  const phoneTyped = String(raw.phone ?? "").trim();
  const phone = phoneTyped ? normalizeLeadPhone(phoneTyped) : null;
  if (!phoneTyped) errors.phone = TRIP_REQUEST_ERRORS.phone;
  else if (!phone) errors.phone = TRIP_REQUEST_ERRORS.phoneInvalid;

  // Refused when too long, never cut down: a truncated address is a different one.
  const email = String(raw.email ?? "").trim().toLowerCase();
  if (!isDeliverableEmail(email)) errors.email = TRIP_REQUEST_ERRORS.email;

  const notes = cleanNotes(raw.notes);
  if (notes.length > NOTES_MAX) errors.notes = TRIP_REQUEST_ERRORS.notesLong;

  if (Object.keys(errors).length > 0 || !phone) return { ok: false, errors };

  return {
    ok: true,
    data: {
      destinations: destinations || null,
      dates: dates || null,
      groupSize,
      organization: organization || null,
      name,
      phone,
      email,
      notes: notes || null,
    },
  };
}

/** The first field, in the page's order, that has an error. */
export function firstErrorField(errors: TripRequestErrors): TripRequestField | undefined {
  return FIELD_ORDER.find((field) => errors[field]);
}

// ---- prefill ------------------------------------------------------------------

/**
 * What a link can bring to the form: ?idea=napa-valley from a trip idea fills
 * "Where to?" with the idea's place, and ?from=/plan/sorority-trips says which
 * page the visitor clicked through from, which Carter sees on the lead.
 * Anything that is not valid is dropped, never repaired.
 *
 * These parameter names are a contract with every link into the form, so build
 * links with planHref rather than by hand.
 */
export type PlanPrefill = {
  /** A slug in lib/trip-ideas.ts; checked against that list by the caller. */
  idea?: string;
  /** A path on this site: "/", "/plan/sorority-trips". */
  from?: string;
};

type Params = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export const IDEA_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
/** A path on this site, as a link reports it: "/", "/plan/sorority-trips", "/ideas/napa". */
export const SITE_PATH = /^\/[a-z0-9\-/]{0,100}$/;

export function parsePlanPrefill(params: Params): PlanPrefill {
  const out: PlanPrefill = {};
  const idea = first(params.idea);
  if (idea && idea.length <= 60 && IDEA_SLUG.test(idea)) out.idea = idea;
  const from = first(params.from);
  // "home" is what the first version of the home page sent.
  if (from === "home") out.from = "/";
  else if (from && SITE_PATH.test(from)) out.from = from;
  return out;
}

/** The link to /plan that carries these. */
export function planHref(prefill: PlanPrefill = {}, hash = ""): string {
  const params = new URLSearchParams();
  if (prefill.idea) params.set("idea", prefill.idea);
  if (prefill.from) params.set("from", prefill.from);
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
export const leadStatusLabel = (v: string) => labelFrom(LEAD_STATUSES, v);

// ---- where the visitor came from ---------------------------------------------

/**
 * The visit's campaign tags as the browser reports them (captureFirstTouch in
 * components/ui/useWaitlistSignup.ts, the first page of the tab): Instagram's
 * own link-in-bio tags (utm_source=ig, utm_medium=social,
 * utm_content=link_in_bio), an ad's utm tags, Meta's click id and the
 * referring site.
 */
export type LeadSource = {
  src: string | null;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  utmContent: string | null;
  utmTerm: string | null;
  fbclid: string | null;
  /** The referring site's host name only ("l.instagram.com"), never a full URL. */
  referrer: string | null;
};

const TAG = /^[\w.\-+ /:|]+$/;
// Meta's click ids are URL-safe base64 with underscores and hyphens.
const FBCLID = /^[A-Za-z0-9_\-]{10,255}$/;

/**
 * Everything arrives from the browser, so each value is checked against a
 * plain pattern and a length, and anything that does not fit is dropped rather
 * than repaired: these end up in an email body and a column.
 */
export function cleanLeadSource(raw: unknown): LeadSource {
  const get = (key: string): unknown => (raw && typeof raw === "object" ? (raw as Record<string, unknown>)[key] : undefined);
  const tag = (key: string, max = 80): string | null => {
    const value = get(key);
    if (typeof value !== "string") return null;
    const token = value.trim();
    return token && token.length <= max && TAG.test(token) ? token : null;
  };
  const src = get("src");
  const fbclid = get("fbclid");
  const referrer = get("referrer");
  return {
    // Lowercased: it is the column people filter on (lib/signup-context.ts).
    src: typeof src === "string" && /^[a-z0-9_-]{1,40}$/.test(src.trim().toLowerCase()) ? src.trim().toLowerCase() : null,
    utmSource: tag("source"),
    utmMedium: tag("medium"),
    utmCampaign: tag("campaign"),
    utmContent: tag("content"),
    utmTerm: tag("term"),
    fbclid: typeof fbclid === "string" && FBCLID.test(fbclid.trim()) ? fbclid.trim() : null,
    referrer:
      typeof referrer === "string" && /^[a-z0-9.\-]{1,80}$/i.test(referrer.trim()) ? referrer.trim().toLowerCase() : null,
  };
}

/** "utm_source=ig, utm_medium=social, from l.instagram.com", for the email and the admin card. */
export function sourceSummary(source: LeadSource): string {
  return [
    source.src && `src=${source.src}`,
    source.utmSource && `utm_source=${source.utmSource}`,
    source.utmMedium && `utm_medium=${source.utmMedium}`,
    source.utmCampaign && `utm_campaign=${source.utmCampaign}`,
    source.utmContent && `utm_content=${source.utmContent}`,
    source.utmTerm && `utm_term=${source.utmTerm}`,
    source.referrer && `from ${source.referrer}`,
    source.fbclid && "Meta click id",
  ]
    .filter(Boolean)
    .join(", ");
}

/**
 * One word for where a lead came from, for the subject line and the admin
 * card: Instagram when any of the tags or the referrer say so.
 */
export function sourceChannel(source: LeadSource): string | null {
  const hay = [source.utmSource, source.referrer].filter(Boolean).join(" ").toLowerCase();
  if (/\b(ig|instagram)\b|instagram\.com/.test(hay)) return "Instagram";
  if (/\b(fb|facebook)\b|facebook\.com/.test(hay)) return "Facebook";
  if (/tiktok/.test(hay)) return "TikTok";
  if (source.fbclid) return "Instagram or Facebook";
  if (source.utmSource) return source.utmSource;
  return source.referrer;
}
