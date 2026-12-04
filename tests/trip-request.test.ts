/*
 * "Plan your trip" (one short form since 4 December 2026): the form's rules,
 * its links, where a lead came from, and the promise that the table refuses
 * exactly what the form refuses.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  EMPTY_TRIP_REQUEST,
  FIELD_ORDER,
  GROUP_SIZES,
  LEAD_STATUSES,
  cleanLeadSource,
  firstErrorField,
  normalizeLeadPhone,
  parsePlanPrefill,
  planHref,
  sourceChannel,
  sourceSummary,
  validateTripRequest,
  type TripRequestInput,
} from "@/lib/trip-request";

const GOOD: TripRequestInput = {
  destinations: "Nashville or Charleston",
  dates: "A weekend in April",
  groupSize: "20-49",
  organization: "Auburn Alpha Delta Pi",
  name: "Jordan Lee",
  phone: "(205) 555-0123",
  email: "Jordan@Example.edu ",
  notes: "Formal on the Saturday night.",
};

test("a complete request comes back clean", () => {
  const result = validateTripRequest(GOOD);
  assert.ok(result.ok);
  assert.equal(result.data.email, "jordan@example.edu");
  assert.equal(result.data.phone, "+12055550123");
  assert.equal(result.data.groupSize, "20-49");
  assert.equal(result.data.organization, "Auburn Alpha Delta Pi");
  assert.equal(result.data.dates, "A weekend in April");
});

test("only name, phone and email are required", () => {
  const result = validateTripRequest({
    ...EMPTY_TRIP_REQUEST,
    name: "Jordan Lee",
    phone: "205 555 0123",
    email: "jordan@example.edu",
  });
  assert.ok(result.ok);
  assert.equal(result.data.destinations, null);
  assert.equal(result.data.dates, null);
  assert.equal(result.data.groupSize, null);
  assert.equal(result.data.organization, null);
  assert.equal(result.data.notes, null);

  const empty = validateTripRequest(EMPTY_TRIP_REQUEST);
  assert.ok(!empty.ok);
  assert.deepEqual(Object.keys(empty.errors).sort(), ["email", "name", "phone"]);
});

test("an unknown group size is refused, never stored", () => {
  const result = validateTripRequest({ ...GOOD, groupSize: "3" });
  assert.ok(!result.ok);
  assert.ok(result.errors.groupSize);
});

test("phone: US numbers however typed, or + and a country code", () => {
  assert.equal(normalizeLeadPhone("(205) 555-0123"), "+12055550123");
  assert.equal(normalizeLeadPhone("1 205 555 0123"), "+12055550123");
  assert.equal(normalizeLeadPhone("+44 20 7946 0958"), "+442079460958");
  assert.equal(normalizeLeadPhone("+52 55 1234 5678"), "+525512345678");
  // Not a US number, and no + to say it is from somewhere else.
  assert.equal(normalizeLeadPhone("555-0123"), null);
  assert.equal(normalizeLeadPhone("205 155 0123"), null);
  assert.equal(normalizeLeadPhone("+1 205 155 0123"), null);
  assert.equal(normalizeLeadPhone("+44 12"), null);
  assert.equal(normalizeLeadPhone("call me"), null);

  const missing = validateTripRequest({ ...GOOD, phone: "" });
  assert.ok(!missing.ok);
  assert.match(missing.errors.phone ?? "", /Add your phone/);
  const wrong = validateTripRequest({ ...GOOD, phone: "12345" });
  assert.ok(!wrong.ok);
  assert.match(wrong.errors.phone ?? "", /10-digit/);
});

test("names and free text keep markup out", () => {
  for (const field of ["destinations", "dates", "organization"] as const) {
    const result = validateTripRequest({ ...GOOD, [field]: "<b>hi</b>" });
    assert.ok(!result.ok, field);
    assert.ok(result.errors[field], field);
  }
  const name = validateTripRequest({ ...GOOD, name: "Robert'); DROP TABLE" });
  assert.ok(!name.ok);
  assert.ok(validateTripRequest({ ...GOOD, name: "Zoë O’Brien-Núñez" }).ok);
  const long = validateTripRequest({ ...GOOD, notes: "x".repeat(1001) });
  assert.ok(!long.ok);
});

test("the first error is the first on the page", () => {
  const result = validateTripRequest({ ...GOOD, email: "nope", dates: "<x>" });
  assert.ok(!result.ok);
  assert.equal(firstErrorField(result.errors), "dates");
  // Every field the form has, once, in the page's order.
  assert.deepEqual([...FIELD_ORDER].sort(), Object.keys(EMPTY_TRIP_REQUEST).sort());
});

test("prefill keeps real answers and drops the rest", () => {
  assert.deepEqual(parsePlanPrefill({ idea: "nashville-weekend", from: "/plan/sorority-trips" }), {
    idea: "nashville-weekend",
    from: "/plan/sorority-trips",
  });
  assert.deepEqual(parsePlanPrefill({ from: "home" }), { from: "/" });
  assert.deepEqual(parsePlanPrefill({ idea: "../etc", from: "https://evil.example" }), {});
  assert.deepEqual(parsePlanPrefill({ idea: ["napa-valley", "x"] }), { idea: "napa-valley" });
});

test("planHref and parsePlanPrefill agree", () => {
  for (const prefill of [{}, { idea: "napa-valley" }, { from: "/" }, { idea: "napa-valley", from: "/ideas" }]) {
    const url = new URL(planHref(prefill), "https://www.outrider.travel");
    assert.equal(url.pathname, "/plan");
    assert.deepEqual(parsePlanPrefill(Object.fromEntries(url.searchParams)), prefill);
  }
  assert.equal(planHref({}, "#form"), "/plan#form");
});

test("where a lead came from: Instagram's own tags, an ad, the referrer", () => {
  const bio = cleanLeadSource({
    source: "ig",
    medium: "social",
    content: "link_in_bio",
    fbclid: "PAZXh0bgNhZW0CMTEAAabc_DEF-123",
    referrer: "L.Instagram.com",
  });
  assert.equal(bio.utmSource, "ig");
  assert.equal(bio.utmContent, "link_in_bio");
  assert.equal(bio.referrer, "l.instagram.com");
  assert.equal(bio.fbclid, "PAZXh0bgNhZW0CMTEAAabc_DEF-123");
  assert.equal(sourceChannel(bio), "Instagram");
  assert.equal(
    sourceSummary(bio),
    "utm_source=ig, utm_medium=social, utm_content=link_in_bio, from l.instagram.com, Meta click id",
  );

  // Anything that does not look like a tag is dropped, not repaired.
  const junk = cleanLeadSource({
    source: "<script>",
    fbclid: "has spaces in it",
    referrer: "https://x.test/path",
    src: "Launch Night!",
    campaign: "x".repeat(81),
  });
  assert.deepEqual(junk, {
    src: null,
    utmSource: null,
    utmMedium: null,
    utmCampaign: null,
    utmContent: null,
    utmTerm: null,
    fbclid: null,
    referrer: null,
  });
  assert.equal(cleanLeadSource(null).utmSource, null);
  assert.equal(sourceChannel(cleanLeadSource({ fbclid: "IwAR0abcdefghij" })), "Instagram or Facebook");
  assert.equal(sourceChannel(cleanLeadSource({})), null);
});

/*
 * The migration repeats the option lists as CHECKs. If they drift, the form
 * accepts an answer the table then refuses, and that request is saved only in
 * the team's email. Read straight from the SQL, so this fails the moment
 * either side changes alone.
 */
test("the table's CHECKs list exactly the form's options", () => {
  const sql = readFileSync("prisma/migrations/20261201120000_trip_requests/migration.sql", "utf8");
  const listIn = (constraint: string): string[] => {
    const at = sql.indexOf(`CONSTRAINT ${constraint}`);
    assert.ok(at >= 0, constraint);
    const inList = sql.indexOf(" IN (", at);
    const body = sql.slice(inList, sql.indexOf(")", inList) + 1);
    return [...body.matchAll(/'([^']+)'/g)].map((m) => m[1]).sort();
  };
  const values = (options: ReadonlyArray<{ value: string }>) => options.map((o) => o.value).sort();
  assert.deepEqual(listIn("trip_requests_status"), values(LEAD_STATUSES));
  assert.deepEqual(listIn("trip_requests_group_size"), values(GROUP_SIZES));
});

test("every stored phone fits the table's phone CHECK", () => {
  const sql = readFileSync("prisma/migrations/20261201120000_trip_requests/migration.sql", "utf8");
  const pattern = /phone ~ '([^']+)'/.exec(sql)?.[1];
  assert.ok(pattern);
  const check = new RegExp(pattern);
  for (const typed of ["(205) 555-0123", "+44 20 7946 0958", "+52 55 1234 5678", "+1 (970) 555 0123"]) {
    const phone = normalizeLeadPhone(typed);
    assert.ok(phone && check.test(phone), typed);
  }
});
