/*
 * Spring break for ambassadors with no sign-up step (Carter, 2 December 2026):
 * a short share link, the inviter's first name, and the section at the top of
 * the dashboard and the admin list, both from buildSpringBreakView.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { SPRING_BREAK_2027 } from "@/lib/ambassador-program";
import { buildSpringBreakView, isOwnBooking, type SpringBreakCredit, type SpringBreakTraveler } from "@/lib/ambassador-rules";
import { referralFirstName, shareLinkPath } from "@/lib/referral-cookie";
import { AMBASSADOR_PORTAL } from "@/lib/site-content";

const SB = SPRING_BREAK_2027.id;
const olivia = { name: "Olivia Adams", code: "ADAMS", userId: "u-olivia", email: "olivia@example.edu" };

function credit(over: Partial<SpringBreakCredit>): SpringBreakCredit {
  return {
    status: "deposit_paid",
    traveler: "Sarah Kim",
    email: "sarah@example.edu",
    userId: "u-sarah",
    tripStart: "2027-03-08",
    programId: SB,
    counts: false,
    isHold: false,
    isTest: false,
    refunded: false,
    ...over,
  };
}

test("the share link is /sb/ and the code, in capitals", () => {
  assert.equal(shareLinkPath("ADAMS"), "/sb/ADAMS");
  assert.equal(shareLinkPath("adams"), "/sb/ADAMS");
});

test("only the first name of an ambassador ever reaches a stranger's browser", () => {
  assert.equal(referralFirstName("Olivia Adams"), "Olivia");
  assert.equal(referralFirstName("  olivia  "), "Olivia");
  assert.equal(referralFirstName("Zoë Brooks"), "Zoë");
  assert.equal(referralFirstName("<b>Olivia</b>"), "BOliviab");
  assert.equal(referralFirstName("olivia@example.edu"), "Oliviaexampleedu");
  assert.equal(referralFirstName(""), null);
  assert.equal(referralFirstName("1234"), null);
  assert.equal(referralFirstName(null), null);
});

test("booked is a live booking with their code; paid is paid in full; the rest is pending", () => {
  const view = buildSpringBreakView(
    olivia,
    [
      credit({ traveler: "Sarah Kim", status: "paid_in_full", counts: true }),
      credit({ traveler: "Jack Lee", email: "jack@x.edu", userId: "u-jack" }),
      credit({ traveler: "Ana Ruiz", email: "ana@x.edu", userId: "u-ana", status: "pending" }),
      credit({ traveler: "Ben Ode", email: "ben@x.edu", userId: "u-ben", status: "cancelled" }),
      credit({ traveler: "Cal Moe", email: "cal@x.edu", userId: "u-cal", refunded: true, status: "paid_in_full" }),
      credit({ traveler: "Dee Fox", email: "dee@x.edu", userId: "u-dee", programId: "telluride-2026", tripStart: "2027-01-04" }),
      credit({ traveler: "Eve Tan", email: "eve@x.edu", userId: "u-eve", isTest: true }),
    ],
    [],
    SPRING_BREAK_2027,
  );
  assert.equal(view.booked, 2);
  assert.equal(view.paid, 1);
  assert.equal(view.earned, 100);
  assert.equal(view.free, false);
  assert.deepEqual(view.friends, [
    { name: "Sarah", week: "March 8", paid: true },
    { name: "Jack", week: "March 8", paid: false },
  ]);
  assert.equal(view.goal, 10);
});

test("test bookings count only on a sandbox build", () => {
  const credits = [credit({ isTest: true, status: "paid_in_full", counts: true })];
  assert.equal(buildSpringBreakView(olivia, credits, [], SPRING_BREAK_2027).booked, 0);
  assert.equal(buildSpringBreakView(olivia, credits, [], SPRING_BREAK_2027, true).paid, 1);
});

test("their own booking is their trip, never a friend, even through their own link", () => {
  const own = credit({ traveler: "Olivia Adams", email: "Olivia@Example.edu", userId: "other-account", status: "paid_in_full", counts: true });
  const travelers: SpringBreakTraveler[] = [
    { userId: "u-olivia", email: "olivia@example.edu", status: "paid_in_full", tripStart: "2027-03-15", isTest: false },
    { userId: "u-sarah", email: "sarah@example.edu", status: "deposit_paid", tripStart: "2027-03-08", isTest: false },
  ];
  const view = buildSpringBreakView(olivia, [own], travelers, SPRING_BREAK_2027);
  assert.equal(view.booked, 0);
  assert.equal(view.paid, 0);
  assert.deepEqual(view.own, { booked: true, paidInFull: true, week: "March 15" });

  const none = buildSpringBreakView(olivia, [], travelers.slice(1), SPRING_BREAK_2027);
  assert.deepEqual(none.own, { booked: false, paidInFull: false, week: null });
  // A cancelled or test booking of their own is not a trip.
  const cancelled = buildSpringBreakView(olivia, [], [{ ...travelers[0], status: "cancelled" }], SPRING_BREAK_2027);
  assert.equal(cancelled.own.booked, false);
  assert.equal(isOwnBooking({ userId: null, email: null }, { userId: null, email: null }), false);
});

test("ten paid friends and the trip is free; $100 for each", () => {
  const credits = Array.from({ length: 10 }, (_, i) =>
    credit({ traveler: `Friend ${i}`, email: `f${i}@x.edu`, userId: `u-${i}`, status: "paid_in_full", counts: true }),
  );
  const view = buildSpringBreakView(olivia, credits, [], SPRING_BREAK_2027);
  assert.equal(view.paid, 10);
  assert.equal(view.earned, 1000);
  assert.equal(view.free, true);
});

test("a friend with no name on their account shows as 'A friend', never an email", () => {
  const view = buildSpringBreakView(olivia, [credit({ traveler: "" })], [], SPRING_BREAK_2027);
  assert.equal(view.friends[0].name, "A friend");
});

test("the dashboard's spring break copy keeps the house rules", () => {
  const c = AMBASSADOR_PORTAL.springBreak;
  const copy = JSON.stringify([
    Object.values(c).map((v) => (typeof v === "function" ? "" : v)),
    c.paidOf(10),
    c.earned("$300"),
    c.creditLine("$100", 10),
    c.friendsLine(3, 1),
    c.ownBooked("March 8", true),
    c.ownBooked("March 8", false),
  ]);
  assert.doesNotMatch(copy, /·|—|!/);
  assert.match(c.creditLine("$100", 10), /^\$100 off your own trip for every friend who pays in full\. Bring 10 and it’s free\.$/);
});
