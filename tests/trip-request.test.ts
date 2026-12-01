/*
 * "Plan your trip" (1 December 2026): the form's rules, its prefill links, and
 * the promise that the table refuses exactly what the form refuses.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  BUDGETS,
  CONTACT_METHODS,
  EMPTY_TRIP_REQUEST,
  GROUP_SIZES,
  GROUP_TYPES,
  LEAD_STATUSES,
  ROLES,
  STEPS,
  VIBES,
  datesSummary,
  firstStepWithErrors,
  parsePlanPrefill,
  planHref,
  prefillCompletesStepOne,
  stepErrors,
  validateTripRequest,
  type TripRequestInput,
} from "@/lib/trip-request";

const NOW = new Date("2026-12-01T18:00:00Z");

const GOOD: TripRequestInput = {
  ...EMPTY_TRIP_REQUEST,
  groupType: "sorority",
  groupSize: "20-49",
  school: "Auburn",
  organization: "Alpha Delta Pi",
  dateStart: "2027-04-09",
  dateEnd: "2027-04-11",
  destinations: "Nashville or Charleston",
  vibes: ["city", "food-wine"],
  budget: "1000-2000",
  name: "Jordan Lee",
  email: "Jordan@Example.edu ",
  phone: "(205) 555-0123",
  role: "social-chair",
  contactMethod: "text",
  notes: "Formal on the Saturday night.",
};

test("a complete request comes back clean", () => {
  const result = validateTripRequest(GOOD, NOW);
  assert.ok(result.ok);
  assert.equal(result.data.email, "jordan@example.edu");
  assert.equal(result.data.phone, "+12055550123");
  assert.deepEqual(result.data.vibes, ["city", "food-wine"]);
  assert.equal(result.data.organization, "Alpha Delta Pi");
});

test("vibes come back in the list's order, once each", () => {
  const result = validateTripRequest({ ...GOOD, vibes: ["food-wine", "ski", "food-wine"] }, NOW);
  assert.ok(result.ok);
  assert.deepEqual(result.data.vibes, ["ski", "food-wine"]);
});

test("an unknown option is refused, never stored", () => {
  for (const field of ["groupType", "groupSize", "budget", "role", "contactMethod"] as const) {
    const result = validateTripRequest({ ...GOOD, [field]: "nope" }, NOW);
    assert.ok(!result.ok, field);
    assert.ok(result.errors[field], field);
  }
  const vibes = validateTripRequest({ ...GOOD, vibes: ["ski", "yacht"] }, NOW);
  assert.ok(!vibes.ok && vibes.errors.vibes);
});

test("dates: one is needed unless they are flexible", () => {
  const none = validateTripRequest({ ...GOOD, dateStart: "", dateEnd: "" }, NOW);
  assert.ok(!none.ok && none.errors.dateStart);
  const flexible = validateTripRequest({ ...GOOD, dateStart: "", dateEnd: "", datesFlexible: true }, NOW);
  assert.ok(flexible.ok);
  assert.equal(flexible.data.dateStart, null);
});

test("dates: real, not past, in order, not absurd", () => {
  const cases: [Partial<TripRequestInput>, string][] = [
    [{ dateStart: "2027-02-30" }, "dateStart"],
    [{ dateStart: "2026-11-01" }, "dateStart"],
    [{ dateStart: "2031-01-01" }, "dateStart"],
    [{ dateStart: "2027-04-09", dateEnd: "2027-04-01" }, "dateEnd"],
    [{ dateStart: "2027-01-01", dateEnd: "2028-06-01" }, "dateEnd"],
  ];
  for (const [patch, field] of cases) {
    const result = validateTripRequest({ ...GOOD, ...patch }, NOW);
    assert.ok(!result.ok, JSON.stringify(patch));
    assert.ok(result.errors[field as keyof TripRequestInput], JSON.stringify(patch));
  }
  // Today, and yesterday in UTC (late evening in Alabama), are both fine.
  assert.ok(validateTripRequest({ ...GOOD, dateStart: "2026-12-01", dateEnd: "" }, NOW).ok);
  assert.ok(validateTripRequest({ ...GOOD, dateStart: "2026-11-30", dateEnd: "" }, NOW).ok);
});

test("where: a place or 'help me choose'", () => {
  const none = validateTripRequest({ ...GOOD, destinations: "" }, NOW);
  assert.ok(!none.ok && none.errors.destinations);
  assert.ok(validateTripRequest({ ...GOOD, destinations: "", helpChoose: true }, NOW).ok);
  const markup = validateTripRequest({ ...GOOD, destinations: "<script>" }, NOW);
  assert.ok(!markup.ok && markup.errors.destinations);
});

test("phone: needed to text or call, optional for email", () => {
  const textNoPhone = validateTripRequest({ ...GOOD, phone: "" }, NOW);
  assert.ok(!textNoPhone.ok && textNoPhone.errors.phone);
  const callNoPhone = validateTripRequest({ ...GOOD, phone: "", contactMethod: "call" }, NOW);
  assert.ok(!callNoPhone.ok && callNoPhone.errors.phone);
  const emailNoPhone = validateTripRequest({ ...GOOD, phone: "", contactMethod: "email" }, NOW);
  assert.ok(emailNoPhone.ok);
  assert.equal(emailNoPhone.data.phone, null);
  const badPhone = validateTripRequest({ ...GOOD, phone: "555-0123", contactMethod: "email" }, NOW);
  assert.ok(!badPhone.ok && badPhone.errors.phone);
});

test("names and free text keep markup out", () => {
  const name = validateTripRequest({ ...GOOD, name: "=HYPERLINK(1)" }, NOW);
  assert.ok(!name.ok && name.errors.name);
  const school = validateTripRequest({ ...GOOD, school: "-" }, NOW);
  assert.ok(!school.ok && school.errors.school);
  const notes = validateTripRequest({ ...GOOD, notes: "x".repeat(1001) }, NOW);
  assert.ok(!notes.ok && notes.errors.notes);
});

test("errors are sorted into the step that owns them", () => {
  const result = validateTripRequest({ ...GOOD, budget: "", email: "nope" }, NOW);
  assert.ok(!result.ok);
  assert.deepEqual(Object.keys(stepErrors(0, result.errors)), []);
  assert.deepEqual(Object.keys(stepErrors(1, result.errors)), ["budget"]);
  assert.deepEqual(Object.keys(stepErrors(2, result.errors)), ["email"]);
  assert.equal(firstStepWithErrors(result.errors), 1);
  // Every field belongs to exactly one step.
  const all = STEPS.flatMap((step) => step.fields).sort();
  assert.deepEqual(all, Object.keys(EMPTY_TRIP_REQUEST).sort());
});

test("prefill keeps real answers and drops the rest", () => {
  const prefill = parsePlanPrefill({
    type: "fraternity",
    size: "50-99",
    school: "  Ole Miss ",
    vibe: "golf,yacht,ski",
    idea: "napa-valley",
  });
  assert.deepEqual(prefill, {
    groupType: "fraternity",
    groupSize: "50-99",
    school: "Ole Miss",
    vibes: ["ski", "golf"],
    idea: "napa-valley",
  });
  assert.ok(prefillCompletesStepOne(prefill));
  assert.deepEqual(parsePlanPrefill({ type: "cult", size: "3", school: "<b>", idea: "../etc", vibe: "x" }), {});
  assert.ok(!prefillCompletesStepOne(parsePlanPrefill({ type: "sorority" })));
});

test("planHref and parsePlanPrefill agree", () => {
  const prefill = { groupType: "senior", groupSize: "10-19", school: "Texas A&M", vibes: ["beach"], idea: "cabo" } as const;
  const href = planHref({ ...prefill, vibes: [...prefill.vibes] });
  const url = new URL(href, "https://www.outrider.travel");
  assert.equal(url.pathname, "/plan");
  assert.deepEqual(parsePlanPrefill(Object.fromEntries(url.searchParams)), { ...prefill, vibes: ["beach"] });
  assert.equal(planHref(), "/plan");
});

test("dates read back for a person", () => {
  assert.equal(datesSummary({ dateStart: "2027-03-08", dateEnd: "2027-03-12", datesFlexible: false }), "Mar 8, 2027 to Mar 12, 2027");
  assert.equal(datesSummary({ dateStart: null, dateEnd: null, datesFlexible: true }), "Flexible, none given");
  assert.equal(datesSummary({ dateStart: "2027-03-08", dateEnd: null, datesFlexible: true }), "Mar 8, 2027 (flexible)");
});

/*
 * The migration repeats every option list as a CHECK. If they drift, the form
 * accepts an answer the table then refuses, and that request is saved only in
 * the team's email. Read straight from the SQL, so this fails the moment
 * either side changes alone.
 */
test("the table's CHECKs list exactly the form's options", () => {
  const sql = readFileSync("prisma/migrations/20261201120000_trip_requests/migration.sql", "utf8");
  const listIn = (constraint: string): string[] => {
    const at = sql.indexOf(`CONSTRAINT ${constraint}`);
    assert.ok(at >= 0, constraint);
    const body = sql.slice(at, sql.indexOf(")", sql.indexOf("(", sql.indexOf("CHECK", at)) + 1) + 1);
    return [...body.matchAll(/'([^']+)'/g)].map((m) => m[1]).sort();
  };
  const values = (options: ReadonlyArray<{ value: string }>) => options.map((o) => o.value).sort();
  assert.deepEqual(listIn("trip_requests_status"), values(LEAD_STATUSES));
  assert.deepEqual(listIn("trip_requests_group_type"), values(GROUP_TYPES));
  assert.deepEqual(listIn("trip_requests_group_size"), values(GROUP_SIZES));
  assert.deepEqual(listIn("trip_requests_vibes"), values(VIBES));
  assert.deepEqual(listIn("trip_requests_budget"), values(BUDGETS));
  assert.deepEqual(listIn("trip_requests_role"), values(ROLES));
  assert.deepEqual(listIn("trip_requests_contact_method"), values(CONTACT_METHODS));
});
