/*
 * The team's note about a trip request: readable from a lock screen, the
 * phone first, and loud when it is the only record.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { renderTripRequest, type TripRequestMeta } from "@/lib/email/trip-request";
import { validateTripRequest, EMPTY_TRIP_REQUEST } from "@/lib/trip-request";

const checked = validateTripRequest(
  {
    ...EMPTY_TRIP_REQUEST,
    groupType: "fraternity",
    groupSize: "50-99",
    school: "Ole Miss",
    datesFlexible: true,
    helpChoose: true,
    vibes: ["golf", "beach"],
    budget: "not-sure",
    name: "Sam Hill",
    email: "sam@example.com",
    phone: "662 555 0199",
    role: "president",
    contactMethod: "call",
    notes: "Spring formal.",
  },
  new Date("2026-12-01T12:00:00Z"),
);
assert.ok(checked.ok);
const req = checked.data;

const META: TripRequestMeta = {
  sourcePath: "/plan/fraternity-trips",
  ideaName: "Scottsdale golf weekend",
  referral: "Steven Stein (STEIN)",
  src: null,
  utmSource: "instagram",
  utmMedium: null,
  utmCampaign: "dec",
  referrer: "l.instagram.com",
  adminUrl: "https://www.outrider.travel/admin/leads",
};

test("the subject says who, what and how many", () => {
  const { subject } = renderTripRequest(req, META, { saved: true });
  assert.equal(subject, "Outrider: trip request from Sam Hill (Fraternity, Ole Miss, 50–99)");
});

test("the body leads with how to reach them and carries every answer", () => {
  const { text } = renderTripRequest(req, META, { saved: true });
  const lines = text.split("\n");
  assert.equal(lines[0], "Sam Hill, President");
  assert.equal(lines[1], "Wants to hear by: Call");
  assert.equal(lines[2], "Phone: (662) 555-0199");
  for (const expected of [
    "When: Flexible, none given",
    "Where: wants help choosing",
    "Into: Beach, Golf",
    "Budget per person: Not sure yet",
    "Started from the trip idea: Scottsdale golf weekend",
    "Spring formal.",
    "Ambassador: Steven Stein (STEIN)",
    "Sent from: /plan/fraternity-trips",
    "Came in on: utm_source=instagram, utm_campaign=dec, from l.instagram.com",
    "Work it in https://www.outrider.travel/admin/leads",
  ]) {
    assert.ok(text.includes(expected), expected);
  }
  assert.ok(!text.includes("NOT SAVED"));
  assert.ok(!text.includes("·"));
});

test("an unsaved request says so first", () => {
  const { text } = renderTripRequest(req, META, { saved: false });
  assert.ok(text.startsWith("NOT SAVED"));
  assert.ok(!text.includes("Work it in"));
});
