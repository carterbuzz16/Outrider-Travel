import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";
import { getStripe } from "@/lib/stripe";
import { toCents } from "@/lib/balance";
import {
  SIGNUP_DEADLINE_DAY,
  SPRING_BREAK_DATES_CONFIRMED,
  SPRING_BREAK_STARTS,
  dayInCentral,
} from "@/lib/signup-deadline";

/*
 * When the balance is collected: two equal payments on fixed calendar dates,
 * set per departure (Carter, 13 October 2026), after the $100 deposit
 * (lib/deposit.ts). The dates belong to the trip, not to the day someone
 * books, so everyone on a departure pays on the same two days.
 *
 * Keyed on the trip's start date rather than its id, so a test trip given the
 * same dates (scripts/seed.ts) gets the same schedule, and in code rather than
 * a column on trips, so setting them needed no migration. A departure added
 * later needs its line here, or it falls back to FALLBACK_OFFSET_DAYS.
 *
 * History: two payments at 60 and 30 days before the trip, then 70 and 40
 * (29 September), then one at 37 (8 October, timed a week ahead of The Peaks'
 * second room bill, 30 days before December and 31 before January). These
 * dates put December's last payment after that bill and January's three days
 * before it; Carter chose them knowing that.
 *
 * The Terms, the booking form and the pay page read this. The marketing pages
 * and emails say how the rest is paid in words, so grep for "before the trip"
 * if the count changes.
 *
 * December changed on 27 October 2026 (Carter): the whole balance on the
 * signup deadline, 14 November (SIGNUP_DEADLINE_DAY, lib/signup-deadline.ts),
 * in place of 10 November and 1 December, and nobody books it on the deposit
 * from 11 November (PAY_IN_FULL_FROM_BY_START below). Only new bookings: a
 * booking's installments are written once, when its deposit clears, so those
 * made earlier keep the two dates they agreed to until the team moves them
 * with the traveler's agreement (/admin/ambassadors, moveToSingleBalance).
 */
export const INSTALLMENT_DATES_BY_START: Readonly<Record<string, readonly string[]>> = {
  // Telluride, December 14 to 18, 2026
  "2026-12-14": [SIGNUP_DEADLINE_DAY],
  // Telluride, January 4 to 8, 2027. One payment of the whole balance on
  // December 11 (Carter, 1 December 2026), in place of November 20 and
  // December 1, which had both passed: a booking made after them owed
  // everything the next morning. Only new bookings: a booking's installments
  // are written once, when its deposit clears, so those made earlier keep the
  // two dates they agreed to. From December 4 January is paid in full at
  // booking (PAY_IN_FULL_FROM_BY_START), so this date is for any deposit
  // booking made before then; none existed on December 4.
  "2027-01-04": ["2026-12-11"],
  // Spring break, March 8 to 12 and March 15 to 19, 2027. One payment of the
  // whole balance on January 8, 2027, for both weeks: Carter's date (10 November
  // 2026, "Final balance is due January 8, 2027"), which his trip terms also
  // print (lib/spring-break-terms.ts; a test keeps the two in step). They are
  // listed in the Terms from here, and they are the days real cards are charged.
  "2027-03-08": ["2027-01-08"],
  "2027-03-15": ["2027-01-08"],
};

/**
 * The day (YYYY-MM-DD, Central time) from which a departure is paid in full at
 * booking: the $100 deposit is no longer offered. December from 11 November,
 * three days before its balance date, so nobody puts $100 down and is charged
 * the rest days later. A departure with no line here always offers the deposit.
 */
export const PAY_IN_FULL_FROM_BY_START: Readonly<Record<string, string>> = {
  "2026-12-14": "2026-11-11",
  // January from December 4, 2026 (Carter, that day: "the full payment will be
  // due now and not a deposit anymore"), a week before its December 11 balance
  // date, which is also when its bookings now close (lib/signup-deadline.ts).
  "2027-01-04": "2026-12-04",
  // Three days before spring break's January 8 balance, as December.
  "2027-03-08": "2027-01-05",
  "2027-03-15": "2027-01-05",
};

/*
 * Spring break opened on 10 November 2026 (Carter: "just make sure people can pay
 * the deposit for spring break no problem"), with the January 8 balance above and
 * his own trip terms (lib/spring-break-terms.ts) in place of steps 1 and 2 below:
 * a deposit is refundable if Outrider has not confirmed the week by December 1,
 * which is what covers taking deposits before Zemi's Group Agreement is signed.
 * That date passed, and from 10 December 2026 the term says only that the
 * deposit is non-refundable and applies to the trip balance (Terms 7.2.0).
 * Counsel's spring break waiver is still owed. While the flag was false:
 *   - its departures stay hidden from the public site even if published
 *     (lib/trips.ts), and createBooking refuses them;
 *   - the Terms do not list them and the FAQ does not print them.
 * Test trips on the same dates still book, under CHECKOUT_SANDBOX.
 *
 * To open, in this order:
 *   1. a signed Group Agreement with Zemi and its deposit paid. Its proposal
 *      "does not hold guestrooms": until then "$100 holds your spot" is not true;
 *   2. counsel's spring break text. Every booker has to accept the Assumption of
 *      Risk at the pay step, and it describes skiing and mountain risks only.
 *      Never draft that here (AGENTS.md), and hold this flag until it exists;
 *   3. the real dates above and in lib/signup-deadline.ts;
 *   4. this flag to true, and the Terms to 6.1.0 or above (lib/legal.ts);
 *   5. deploy, then publish the trips.
 * The flag lives in lib/signup-deadline.ts because the nav, a client component,
 * reads it too, and this module is server-only.
 */
export { SPRING_BREAK_DATES_CONFIRMED };

/** False only for a departure whose payment dates are still placeholders. */
export function scheduleConfirmed(startDate: string): boolean {
  return SPRING_BREAK_DATES_CONFIRMED || !SPRING_BREAK_STARTS.includes(startDate);
}

/** Whether a booking made `now` on this departure must be paid in full (see above). */
export function mustPayInFull(startDate: string, now = new Date()): boolean {
  const from = PAY_IN_FULL_FROM_BY_START[startDate];
  return from !== undefined && dayInCentral(now) >= from;
}

/**
 * How the rest is paid on each departure, in words, read from
 * INSTALLMENT_DATES_BY_START so the FAQ answers move with the schedule:
 * "For January, the rest comes off in one payment on December 11."
 * `startDates` picks the departures. Left out, it means Telluride's open one,
 * January: December was called off (Carter, 6 November 2026) and closed on
 * November 14, so it is no longer named (1 December 2026). The sentence names
 * each by its month, and spring break's two share one, so a page that sells
 * spring break passes its own (SPRING_BREAK_STARTS) and each is then named by
 * its day: "For March 8, it's split into two payments".
 */
export function howTheRestIsPaid(startDates: readonly string[] = ["2027-01-04"]): string {
  const month = (iso: string) =>
    new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { month: "long", timeZone: "UTC" });
  const day = (iso: string) =>
    new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "UTC" });
  const monthsRepeat = new Set(startDates.map(month)).size < startDates.length;
  const name = (iso: string) => (monthsRepeat ? day(iso) : month(iso));
  const lines = [...startDates].sort().map((start) => {
    // Past its pay-in-full day a new booking has no rest to pay (January from 4
    // December 2026): the sentence says so rather than naming a balance date
    // nobody booking now will see.
    if (mustPayInFull(start)) return `For ${name(start)}, it’s paid in full when you book.`;
    const dates = balanceDueDates(start);
    return dates.length === 1
      ? `For ${name(start)}, the rest comes off in one payment on ${day(dates[0])}.`
      : `For ${name(start)}, it’s split into ${dates.length === 2 ? "two" : dates.length} payments, ${dates.map(day).join(" and ")}.`;
  });
  return lines.length > 0 ? lines.join(" ") : "The rest is split into payments before the trip.";
}

/**
 * The dates the December departure's bookings agreed to before 27 October
 * 2026. A booking still holding an installment on one of them is on the old
 * schedule (oldDecemberSchedule, /admin/ambassadors).
 */
export const OLD_DECEMBER_DATES: readonly string[] = ["2026-11-10", "2026-12-01"];

// A trip with no dates above pays the balance in one payment this many days
// before it starts, the rule in force from 8 to 13 October 2026.
export const FALLBACK_OFFSET_DAYS = 37;

/** The due dates (YYYY-MM-DD) set for a trip, before any is moved up for a late booking. */
export function balanceDueDates(startDate: string): string[] {
  const set = INSTALLMENT_DATES_BY_START[startDate];
  if (set) return [...set];
  // start_date is a bare YYYY-MM-DD, which Date parses as UTC midnight, so
  // the subtraction has to be UTC too or a westward timezone lands a day out.
  const date = new Date(startDate);
  date.setUTCDate(date.getUTCDate() - FALLBACK_OFFSET_DAYS);
  return [date.toISOString().slice(0, 10)];
}

/**
 * The due dates (YYYY-MM-DD) a booking made `now` on a trip starting
 * `startDate` gets. scheduleInstallments writes these and the checkout pages
 * show them, so they always agree.
 *
 * A date that is today or already past becomes tomorrow (UTC), and the cron
 * charges it on that day's run. Left in the past it would be charged on the
 * next run anyway, but every page that shows the schedule (the authorization
 * above the pay button, the confirmation, the bookings page) would print a
 * date that had already gone. `late` marks a date moved up that way, so
 * checkout can say why money comes off so soon.
 *
 * Two dates that land on the same day become one payment: a December booking
 * made on 30 November owes its first payment tomorrow, which is 1 December,
 * the day of the second; a January booking made in December owes both
 * tomorrow. One charge for the lot, not two on the same card the same morning.
 */
export function installmentDates(startDate: string, now = new Date()): { date: string; late: boolean }[] {
  const tomorrow = tomorrowUtc(now);
  const dates: { date: string; late: boolean }[] = [];
  for (const due of balanceDueDates(startDate)) {
    const row = due < tomorrow ? { date: tomorrow, late: true } : { date: due, late: false };
    const same = dates.find((d) => d.date === row.date);
    if (same) same.late = same.late || row.late;
    else dates.push(row);
  }
  return dates;
}

function tomorrowUtc(now: Date): string {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1)).toISOString().slice(0, 10);
}

/**
 * Why money comes off sooner than the trip's set dates, for a booking made
 * `now`, or null when it does not. Said beside the schedule on the booking
 * form and the pay page, so nobody picks "$100 today" expecting the rest
 * weeks away and finds it charged tomorrow.
 */
export function latePaymentNote(startDate: string, now = new Date()): string | null {
  const set = balanceDueDates(startDate);
  const tomorrow = tomorrowUtc(now);
  const passed = set.filter((due) => due < tomorrow).length;
  if (passed === 0) return null;
  if (set.length === 1) {
    return "The payment date for this trip has passed, so the rest comes off the day after you book.";
  }
  const which =
    passed < set.length
      ? "The first payment date for this trip has"
      : set.length === 2
        ? "Both payment dates for this trip have"
        : "Every payment date for this trip has";
  // Merged into one (installmentDates): on 30 November the moved-up December
  // payment lands on 1 December with the second.
  const what =
    installmentDates(startDate, now).length === 1
      ? "the rest comes off in one payment the day after you book"
      : "that payment comes off the day after you book";
  return `${which} passed, so ${what}.`;
}

/**
 * Splits a balance into `n` even shares, the last absorbing any rounding
 * remainder so they always sum exactly to the balance.
 */
export function splitBalance(remaining: number, n: number): number[] {
  const base = Math.floor((remaining / n) * 100) / 100;
  const amounts: number[] = Array(n).fill(base);
  amounts[n - 1] = Math.round((remaining - base * (n - 1)) * 100) / 100;
  return amounts;
}

/**
 * The installments a booking made `now` gets for a balance of `remaining`:
 * installmentDates' dates, splitBalance's amounts. What scheduleInstallments
 * writes, and what checkout shows before the rows exist.
 */
export function installmentSchedule(
  startDate: string,
  remaining: number,
  now = new Date(),
): { date: string; late: boolean; amount: number }[] {
  if (remaining <= 0) return [];
  const dates = installmentDates(startDate, now);
  const amounts = splitBalance(remaining, dates.length);
  return dates.map((d, i) => ({ ...d, amount: amounts[i] }));
}

// Called once, right after the deposit's payment_intent.succeeded webhook
// flips the booking pending -> deposit_paid (see lib/payments.ts).
export async function scheduleInstallments(
  admin: SupabaseClient<Database>,
  booking: { id: string; trip_id: string; total_amount: number; deposit_amount: number }
) {
  const remaining = Math.round((booking.total_amount - booking.deposit_amount) * 100) / 100;
  if (remaining <= 0) return;

  // A booking cancelled while its deposit was confirming has nothing to
  // collect. The caller's pending -> deposit_paid transition only proves the
  // status at that instant, and the traveler can press cancel in between.
  const [{ data: trip }, { data: current }] = await Promise.all([
    admin.from("trips").select("start_date").eq("id", booking.trip_id).single(),
    admin.from("bookings").select("status").eq("id", booking.id).single(),
  ]);

  // A failed read is not a "no": the check after the insert still covers it.
  if (!trip || (current && current.status !== "deposit_paid")) return;

  const rows = installmentSchedule(trip.start_date, remaining).map(({ date, amount }) => ({
    booking_id: booking.id,
    amount,
    status: "scheduled" as const,
    scheduled_date: date,
  }));

  const { data: inserted } = await admin.from("payments").insert(rows).select("id");

  // The check above and the insert are two statements, so a cancellation can
  // still land between them. cancelBooking writes the status and then cancels
  // every scheduled row; this writes the rows and then reads the status. One
  // of the two always runs second and sees the other, so no installment
  // survives on a cancelled booking.
  const { data: after } = await admin.from("bookings").select("status").eq("id", booking.id).single();
  if (after?.status === "cancelled" && inserted && inserted.length > 0) {
    await admin
      .from("payments")
      .update({ status: "canceled" })
      .in(
        "id",
        inserted.map((r) => r.id),
      )
      .eq("status", "scheduled");
  }
}

/*
 * -- Applying an early payment to the schedule ---------------------------------
 *
 * A traveler can pay down their balance from the bookings page at any time
 * (startBalancePayment in bookings/actions.ts). Once Stripe confirms that
 * payment, the installments still due have to shrink by the same amount, or
 * the cron would go on to collect the full original schedule on top of it.
 *
 * reconcileInstallments does that, and it is written as "make the schedule
 * match what is owed" rather than "subtract this payment". Given the booking
 * total, what has cleared, and what is already on its way through Stripe, the
 * open installments should add up to exactly the difference; anything above
 * that comes off the earliest ones first, cancelling those it covers and
 * reducing the one it only partly covers. Because it works from the current
 * state and not from the event that triggered it, running it twice is the
 * same as running it once, which is what makes Stripe's redelivered webhooks
 * harmless. It runs after every balance payment and every installment
 * outcome, and the cron runs it before it charges anything.
 *
 * It never raises an installment. If the schedule comes up short of what is
 * owed (an admin cancelled a row by hand, say) the gap stays for a person to
 * sort out, rather than the code inventing a charge nobody agreed to.
 */

// How long after the cron stamps an installment's last_attempted_at the row is
// treated as mid-charge and left alone. The cron claims a row by writing that
// timestamp before it creates the PaymentIntent (see
// app/api/cron/charge-installments), so inside this window a charge for the
// full amount may already be on its way to the card, and reducing the row
// would record less than was taken. A charge takes seconds; fifteen minutes is
// slack for a slow run, and anything held back here is picked up by the
// cron's own reconcile before its next attempt.
export const INSTALLMENT_LOCK_MINUTES = 15;

// Rows that still stand for money owed. `failed` is an installment the cron
// gave up on and an admin is chasing: it is still owed, so an early payment
// covers it as well as any other.
const OPEN_STATUSES: readonly string[] = ["scheduled", "requires_action", "failed"];

type ScheduleRow = {
  id: string;
  status: Database["public"]["Enums"]["payment_status"];
  amount: number;
  scheduled_date: string | null;
  stripe_payment_intent_id: string | null;
  last_attempted_at: string | null;
};

/** Stripe's smallest card charge in USD. */
const MIN_CHARGE_CENTS = 50;

export async function reconcileInstallments(admin: SupabaseClient<Database>, bookingId: string) {
  // Every write below is conditional on the row being exactly as it was read.
  // A miss means the cron or another webhook moved it first, so the picture
  // is read again and worked out from scratch. Each miss means somebody else
  // made progress, so three passes is plenty.
  for (let pass = 0; pass < 3; pass++) {
    if ((await reconcileOnce(admin, bookingId)) === "done") return;
  }
  console.error(`reconcileInstallments: booking ${bookingId} kept changing underneath; left for the next run`);
}

async function reconcileOnce(admin: SupabaseClient<Database>, bookingId: string): Promise<"done" | "conflict"> {
  const { data: booking } = await admin
    .from("bookings")
    .select(
      "id, status, total_amount, payments(id, status, amount, scheduled_date, stripe_payment_intent_id, last_attempted_at)"
    )
    .eq("id", bookingId)
    .single();

  // Only a deposit_paid booking has a schedule to adjust. A cancelled one
  // should not be collecting anything, and money that arrives on it anyway is
  // dealt with by refundOverpayment (lib/overpayment.ts).
  if (!booking || booking.status !== "deposit_paid") return "done";

  const total = toCents(booking.total_amount);
  const paid = booking.payments
    .filter((p) => p.status === "succeeded")
    .reduce((sum, p) => sum + toCents(p.amount), 0);

  const open: ScheduleRow[] = booking.payments.filter(
    (p) => OPEN_STATUSES.includes(p.status) && p.scheduled_date !== null
  );

  let committed = 0;
  const adjustable: ScheduleRow[] = [];
  for (const row of open) {
    if (await isInFlight(row)) committed += toCents(row.amount);
    else adjustable.push(row);
  }

  const target = Math.max(0, total - paid - committed);
  let excess = adjustable.reduce((sum, row) => sum + toCents(row.amount), 0) - target;

  adjustable.sort((a, b) => (a.scheduled_date ?? "").localeCompare(b.scheduled_date ?? ""));

  // Stripe will not charge under 50 cents, so a row must never be left owing
  // 1-49 cents: it could never be collected. When a reduction would leave that
  // little, the row is cancelled instead and the cents are carried onto the
  // next installment. balance.ts already refuses payments that would leave
  // under 50 cents owed in total, so there is always a later row to carry to.
  let carry = 0;
  for (const [index, row] of adjustable.entries()) {
    if (excess <= 0 && carry === 0) break;

    const cents = toCents(row.amount);
    const taken = Math.min(cents, excess);
    excess -= taken;
    let leftOnRow = cents - taken + carry;
    carry = 0;
    if (leftOnRow > 0 && leftOnRow < MIN_CHARGE_CENTS && index < adjustable.length - 1) {
      carry = leftOnRow;
      leftOnRow = 0;
    }
    if (leftOnRow === cents) continue;
    const covered = leftOnRow === 0;

    // A 3DS installment has a live PaymentIntent the traveler can still
    // confirm from the email link. Cancel it at Stripe first, so the link
    // stops working before the row stops asking for it. If Stripe says it
    // already went through, the traveler got there first: start over and it
    // counts as paid.
    if (row.status === "requires_action" && row.stripe_payment_intent_id) {
      if (!(await cancelIntent(row.stripe_payment_intent_id))) return "conflict";
    }

    let patch: Database["public"]["Tables"]["payments"]["Update"];
    if (covered) {
      patch = { status: "canceled" };
    } else if (row.status === "requires_action") {
      // The cancelled intent cannot be reused, so the reduced amount goes back
      // in the queue as an ordinary installment and the cron makes a fresh
      // attempt at it.
      patch = { amount: leftOnRow / 100, status: "scheduled", stripe_payment_intent_id: null };
    } else {
      patch = { amount: leftOnRow / 100 };
    }

    let update = admin
      .from("payments")
      .update(patch)
      .eq("id", row.id)
      .eq("status", row.status)
      .eq("amount", row.amount);
    update = row.last_attempted_at
      ? update.eq("last_attempted_at", row.last_attempted_at)
      : update.is("last_attempted_at", null);

    const { data: written, error } = await update.select("id");
    if (error) {
      console.error(`reconcileInstallments: could not update payment ${row.id}: ${error.message}`);
      return "conflict";
    }
    if (!written || written.length === 0) return "conflict";
  }

  if (total - paid <= 0) {
    await admin.from("bookings").update({ status: "paid_in_full" }).eq("id", bookingId).eq("status", "deposit_paid");
  }
  if (total - paid < 0) {
    // Only reachable if two charges crossed despite the guards (a 3DS
    // confirmation landing in the same second as a balance payment, say). The
    // succeeded handler that called this refunds the excess straight after
    // (refundOverpayment in lib/overpayment.ts); this line is the trail for
    // when that refund cannot be made automatically.
    console.error(
      `reconcileInstallments: booking ${bookingId} is overpaid by $${((paid - total) / 100).toFixed(2)}; the automatic refund follows.`
    );
  }

  return "done";
}

/**
 * Whether an open installment may already be turning into money, in which case
 * its amount is counted as paid and the row is not touched.
 *
 * Two ways that happens: the cron claimed it moments ago and may be mid-charge,
 * or its PaymentIntent has succeeded (or is processing) and the webhook saying
 * so has not landed yet. If Stripe cannot be reached the answer is yes. The
 * cost of a wrong yes is an adjustment made on the next run; the cost of a
 * wrong no is charging someone twice.
 */
async function isInFlight(row: ScheduleRow): Promise<boolean> {
  if (row.status === "scheduled" && row.last_attempted_at) {
    const age = Date.now() - new Date(row.last_attempted_at).getTime();
    if (age < INSTALLMENT_LOCK_MINUTES * 60 * 1000) return true;
  }

  if (!row.stripe_payment_intent_id) return false;

  try {
    const intent = await getStripe().paymentIntents.retrieve(row.stripe_payment_intent_id);
    return intent.status === "succeeded" || intent.status === "processing";
  } catch (err) {
    console.error(
      `reconcileInstallments: could not read ${row.stripe_payment_intent_id}: ${err instanceof Error ? err.message : err}`
    );
    return true;
  }
}

/** True once the intent can no longer take money: cancelled now, or already. */
async function cancelIntent(paymentIntentId: string): Promise<boolean> {
  const stripe = getStripe();
  try {
    const intent = await stripe.paymentIntents.retrieve(paymentIntentId);
    if (intent.status === "canceled") return true;
    if (intent.status === "succeeded" || intent.status === "processing") return false;
    await stripe.paymentIntents.cancel(paymentIntentId);
    return true;
  } catch (err) {
    console.error(`reconcileInstallments: could not cancel ${paymentIntentId}: ${err instanceof Error ? err.message : err}`);
    return false;
  }
}

/**
 * Whether any open installment on the booking is mid-charge (see isInFlight).
 * startBalancePayment refuses to start while one is, because the balance it
 * would offer to take is about to be out of date.
 */
export async function installmentInFlight(admin: SupabaseClient<Database>, bookingId: string): Promise<boolean> {
  const { data: rows } = await admin
    .from("payments")
    .select("id, status, amount, scheduled_date, stripe_payment_intent_id, last_attempted_at")
    .eq("booking_id", bookingId)
    .in("status", ["scheduled", "requires_action", "failed"])
    .not("scheduled_date", "is", null);

  for (const row of rows ?? []) {
    if (await isInFlight(row)) return true;
  }
  return false;
}

/**
 * Moves a December booking made on the old schedule (10 November and 1
 * December) to the new one: everything still scheduled becomes one payment on
 * the signup deadline, SIGNUP_DEADLINE_DAY. Run from /admin/ambassadors once
 * the traveler has agreed, never on its own, since their terms named the old
 * dates.
 *
 * Only `scheduled` rows move. One the cron is charging, or one that failed or
 * is waiting on 3D Secure, needs a person, so the move is refused and nothing
 * changes. The other rows are cancelled first and the first row then takes
 * their amounts, each write conditional on the row still being untouched. In
 * that order the worst a race can leave is less scheduled than is owed, a gap
 * for a person (as reconcileInstallments leaves one), never the same money
 * scheduled twice.
 */
export async function moveToSingleBalance(
  admin: SupabaseClient<Database>,
  bookingId: string,
): Promise<{ ok: true; amount: number } | { ok: false; message: string }> {
  const { data: booking } = await admin
    .from("bookings")
    .select("status, payments(id, status, amount, scheduled_date, stripe_payment_intent_id, last_attempted_at)")
    .eq("id", bookingId)
    .maybeSingle();
  if (!booking || booking.status !== "deposit_paid") {
    return { ok: false, message: "Only a booking on the deposit with a balance still to pay can be moved." };
  }

  const open = booking.payments.filter(
    (p) => OPEN_STATUSES.includes(p.status) && p.scheduled_date !== null,
  ) as ScheduleRow[];
  if (open.length === 0) return { ok: false, message: "Nothing is scheduled on this booking." };
  if (open.some((p) => p.status !== "scheduled")) {
    return { ok: false, message: "A payment on this booking failed or is waiting on the traveler. Sort that out first." };
  }
  for (const row of open) {
    if (await isInFlight(row)) return { ok: false, message: "A payment on this booking is being charged right now. Try again in 15 minutes." };
  }
  if (open.length === 1 && open[0].scheduled_date === SIGNUP_DEADLINE_DAY) {
    return { ok: false, message: "This booking is already on the new schedule." };
  }

  open.sort((a, b) => (a.scheduled_date ?? "").localeCompare(b.scheduled_date ?? ""));
  const [keep, ...rest] = open;
  let movedCents = toCents(keep.amount);
  for (const row of rest) {
    const { data: cancelled } = await admin
      .from("payments")
      .update({ status: "canceled" })
      .eq("id", row.id)
      .eq("status", "scheduled")
      .is("last_attempted_at", null)
      .select("id");
    if (cancelled && cancelled.length > 0) movedCents += toCents(row.amount);
  }

  // The deadline itself, or tomorrow once it has passed, as installmentDates
  // does for a date already gone.
  const tomorrow = tomorrowUtc(new Date());
  const date = SIGNUP_DEADLINE_DAY < tomorrow ? tomorrow : SIGNUP_DEADLINE_DAY;
  const { data: updated } = await admin
    .from("payments")
    .update({ amount: movedCents / 100, scheduled_date: date })
    .eq("id", keep.id)
    .eq("status", "scheduled")
    .is("last_attempted_at", null)
    .select("id");
  if (!updated || updated.length === 0) {
    const gap = (movedCents - toCents(keep.amount)) / 100;
    console.error(`moveToSingleBalance(${bookingId}): installment ${keep.id} changed under the move; $${gap} cancelled and not rescheduled`);
    return {
      ok: false,
      message: `The schedule changed while moving it, and $${gap.toFixed(2)} is no longer scheduled. Check the booking's payments before doing anything else.`,
    };
  }
  return { ok: true, amount: movedCents / 100 };
}

// How long an early payment the traveler started but has not finished holds
// off the cron. See balancePaymentOpen.
export const BALANCE_PAYMENT_HOLD_HOURS = 24;

/**
 * Whether an early payment from the bookings page could still take money on
 * this booking. Balance rows are the `pending` payments with no
 * scheduled_date on a booking whose deposit has cleared.
 *
 * The danger is two charges against one balance. A traveler opens the card
 * form for "the remaining balance", the cron charges an installment, and then
 * the traveler pays: both succeed, and the balance is paid twice. So the cron
 * does not charge a booking while one of these is open. An open one older than
 * `cancelOpenOlderThanMs` is cancelled at Stripe instead (its card form stops
 * working) and stops counting; the cron passes BALANCE_PAYMENT_HOLD_HOURS, so
 * a form left open delays an installment by a day at most, and
 * startBalancePayment passes zero, because a new attempt replaces any earlier
 * one.
 *
 * Processing or succeeded (the webhook has not landed) always counts: that
 * money is moving and cannot be called back. So does anything Stripe will not
 * read or cancel, on the same principle as isInFlight: a wrong yes costs a
 * day, a wrong no costs the traveler.
 */
export async function balancePaymentOpen(
  admin: SupabaseClient<Database>,
  bookingId: string,
  { cancelOpenOlderThanMs }: { cancelOpenOlderThanMs: number },
): Promise<boolean> {
  const { data: pending } = await admin
    .from("payments")
    .select("id, stripe_payment_intent_id")
    .eq("booking_id", bookingId)
    .eq("status", "pending")
    .is("scheduled_date", null);

  const stripe = getStripe();
  for (const row of pending ?? []) {
    if (!row.stripe_payment_intent_id) continue;
    try {
      const intent = await stripe.paymentIntents.retrieve(row.stripe_payment_intent_id);
      if (intent.status === "succeeded" || intent.status === "processing") return true;

      if (intent.status !== "canceled") {
        const age = Date.now() - intent.created * 1000;
        if (age < cancelOpenOlderThanMs) return true;
        await stripe.paymentIntents.cancel(intent.id);
      }
    } catch {
      return true;
    }
    await admin.from("payments").update({ status: "canceled" }).eq("id", row.id).eq("status", "pending");
  }
  return false;
}
