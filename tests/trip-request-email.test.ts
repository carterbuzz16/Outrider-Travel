/*
 * Carter's alert about a trip request: who and how many in the subject, Text
 * and Call first, every answer escaped, and loud when it is the only record.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { renderTripRequest, textOpener, type TripRequestMeta } from "@/lib/email/trip-request";
import { cleanLeadSource, validateTripRequest, EMPTY_TRIP_REQUEST } from "@/lib/trip-request";

// Notes are free text that may hold a "<3"; it reaches the email escaped.
const ok = validateTripRequest({
  ...EMPTY_TRIP_REQUEST,
  destinations: "Cabo, or somewhere warm",
  dates: "Spring break 2027",
  groupSize: "50-99",
  organization: "Ole Miss Sigma Nu",
  name: "Sam Hill",
  email: "sam@example.com",
  phone: "662 555 0199",
  notes: "Spring formal & a pool <3",
});
assert.ok(ok.ok);
const req = ok.data;

const META: TripRequestMeta = {
  sourcePath: "/plan",
  ideaName: "Scottsdale golf weekend",
  referral: "Steven Stein (STEIN)",
  source: cleanLeadSource({ source: "ig", medium: "social", content: "link_in_bio", referrer: "l.instagram.com" }),
  leadUrl: "https://www.outrider.travel/admin/leads#lead-1",
};

test("the subject says who, which group, how many and from where", () => {
  const { subject } = renderTripRequest(req, META, { saved: true });
  assert.equal(subject, "New lead: Sam Hill, Ole Miss Sigma Nu, 50–99 people (Instagram)");
  const bare = validateTripRequest({ ...EMPTY_TRIP_REQUEST, name: "Sam Hill", email: "sam@example.com", phone: "6625550199" });
  assert.ok(bare.ok);
  assert.equal(
    renderTripRequest(bare.data, { ...META, source: cleanLeadSource({}) }, { saved: true }).subject,
    "New lead: Sam Hill",
  );
});

test("the text version leads with how to reach them and carries every answer", () => {
  const { text } = renderTripRequest(req, META, { saved: true });
  const lines = text.split("\n");
  assert.equal(lines[0], "Sam Hill");
  assert.ok(lines[1].startsWith("Text: sms:+16625550199?&body="));
  assert.equal(lines[2], "Call: (662) 555-0199");
  assert.equal(lines[3], "Email: sam@example.com");
  for (const expected of [
    "Group: Ole Miss Sigma Nu",
    "How many: 50–99 people",
    "When: Spring break 2027",
    "Where: Cabo, or somewhere warm",
    "Trip idea: Scottsdale golf weekend",
    "Spring formal & a pool <3",
    "Ambassador: Steven Stein (STEIN)",
    "Sent from: /plan",
    "Came in on: utm_source=ig, utm_medium=social, utm_content=link_in_bio, from l.instagram.com",
    "Open it in leads: https://www.outrider.travel/admin/leads#lead-1",
  ]) {
    assert.ok(text.includes(expected), expected);
  }
  assert.ok(!text.includes("NOT SAVED"));
});

test("the html opens with Text and Call, and escapes what was typed", () => {
  const { html } = renderTripRequest(req, META, { saved: true });
  const smsAt = html.indexOf('href="sms:+16625550199?&amp;body=');
  const telAt = html.indexOf('href="tel:+16625550199"');
  assert.ok(smsAt > 0 && telAt > smsAt, "Text, then Call");
  // Before any of the answers.
  assert.ok(smsAt < html.indexOf("Ole Miss Sigma Nu</td>"));
  assert.ok(html.includes("Spring formal &amp; a pool &lt;3"));
  assert.ok(!html.includes("<3"));
  assert.ok(html.includes("Open in leads"));
  // The opener is in the link, encoded.
  assert.ok(html.includes(encodeURIComponent(textOpener("Sam")).replace(/'/g, "&#39;")));
});

test("nothing a reader sees has a middot or an em dash", () => {
  const { subject, text, html } = renderTripRequest(req, META, { saved: true });
  for (const part of [subject, text, html, textOpener("Sam")]) {
    assert.ok(!part.includes("·"));
    assert.ok(!part.includes("—"));
  }
});

test("an unsaved request says so first", () => {
  const { subject, text, html } = renderTripRequest(req, META, { saved: false });
  assert.ok(subject.startsWith("NOT SAVED"));
  assert.ok(text.startsWith("NOT SAVED"));
  assert.ok(!text.includes("Open it in leads"));
  assert.ok(html.includes("NOT SAVED"));
  assert.ok(!html.includes("Open in leads"));
});
