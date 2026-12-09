"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStripe } from "@/lib/stripe";
import { applyDiscount, computeDepositAmount, computePayInFullAmount } from "@/lib/deposit";
import {
  claimDiscountCode,
  confirmFreeBookingRow,
  discountCodeAmount,
  discountCodeIsForTrip,
  dropDiscountCode,
  normalizeDiscountCode,
} from "@/lib/discount-codes";
import {
  fromCents,
  isPaymentPlan,
  owedCents,
  parseAmountInput,
  validateBalanceAmount,
  type PaymentPlan,
} from "@/lib/balance";
import type Stripe from "stripe";
import { installmentInFlight, mustPayInFull, scheduleConfirmed } from "@/lib/installments";
import { isTestEmail } from "@/lib/ambassador-rules";
import { lookupReferralFor, referralCodeFromCookie } from "@/lib/referral";
import { lineForDestination } from "@/lib/trip-lines";
import { attributionSource } from "@/lib/referral-cookie";
import { departureClosed, signupsClosed } from "@/lib/signup-deadline";
import { paymentKindOf, settleFreeBooking } from "@/lib/payments";
import { syncPaymentFromStripe, syncSetupIntentFromStripe } from "@/lib/stripe-sync";
import { claimDepositWaiver, depositWaiverStatus, isDepositWaiverCode, waiverErrorCode } from "@/lib/deposit-waiver";
import { getOrCreateStripeCustomerId } from "@/lib/customers";
import { checkRateLimit, FAIL_CLOSED } from "@/lib/rate-limit";
import { clientIp } from "@/lib/client-ip";
import { resolveGroupCode } from "@/lib/group-code";
import { creditOrCode, welcomeCreditFor } from "@/lib/welcome-credit";
import { isOfferCode } from "@/lib/code-offer";
import { claimMatches, getTierClaims, normalizeGroupCode } from "@/lib/tier-claims";
import { hasAcceptedAll, recordAcceptance } from "@/lib/legal-acceptance";
import {
  abandonPendingBooking,
  cancelCheckoutIntents,
  chooseAgainPath,
  isStalePending,
  recheckStaleCheckout,
  releasePendingCheckout,
  staleCheckoutMessage,
} from "@/lib/stale-checkout";
import { CHECKOUT_SANDBOX, isTestTrip } from "@/lib/booking-window";
import { bookingsOpenForViewer } from "@/lib/early-access";
import { hasDeparted } from "@/lib/mountain-time";
import { OPEN_INTENT_STATUSES, POSSIBLY_OPEN_PAYMENT_FILTER, cancelOpenIntent } from "@/lib/stripe-intents";
import type { AccountErrorCode, CheckoutErrorCode } from "@/lib/flash";

export async function createBooking(formData: FormData) {
  const tripId = String(formData.get("tripId") ?? "");
  const tierId = String(formData.get("tierId") ?? "");
  const requestedGroupCode = String(formData.get("group_code") ?? "").trim() || null;
  // A giveaway code (lib/discount-codes.ts). Only the code is taken from the
  // form; what it takes off is looked up below, like every other figure.
  const postedCode = normalizeDiscountCode(formData.get("discount_code"));
  // The Referred by box: an ambassador's $0 code (lib/referral.ts), which
  // goes on the booking beside any discount code.
  const postedReferral = normalizeDiscountCode(formData.get("referral_code"));
  // A no-deposit code (NODEPOSIT, lib/deposit-waiver.ts), in its own hidden
  // field once the page has applied it. It can also arrive in either box
  // above, and is moved here below.
  const postedWaiver = normalizeDiscountCode(formData.get("deposit_code"));
  // Where a failure sends the traveler back to: the same trip, package, group
  // code, discount code, referral and no-deposit code, so they land where they
  // were rather than on a blank start. A failure about a code itself leaves
  // that code out (noCode, noWaiver), or the page would repeat the same
  // complaint beside the error.
  const back = {
    tripId,
    tierId,
    groupCode: requestedGroupCode,
    discountCode: postedCode,
    referralCode: postedReferral,
    waiverCode: postedWaiver,
  };
  const noCode = { tripId, tierId, groupCode: requestedGroupCode, referralCode: postedReferral, waiverCode: postedWaiver };
  // Neither the terms nor the text-message opt-in is asked for here any more.
  // The terms are agreed to in the one box on the payment step, recorded by
  // acceptTermsForBooking before the card is confirmed; texts are opted into
  // on the trip page, once there is a phone number to send them to. A form
  // rendered before this change still posts accept_terms and sms_consent, and
  // both are ignored.
  // The only thing taken from the form about money is which of two plans was
  // picked, and only if it is one of the two. Every figure is worked out below
  // from the tier row. A form rendered before this field existed sends nothing,
  // which means the deposit, the only plan there was.
  const postedPlan = String(formData.get("payment_plan") ?? "deposit");
  if (!isPaymentPlan(postedPlan)) {
    checkoutError("invalid_plan", back);
  }
  const requestedPlan: PaymentPlan = postedPlan;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // The form makes the account first (an emailed code, in the order panel),
  // so this is only a form posted without script, or a session that lapsed
  // on the way. Back to the login page, which offers the same code, and from
  // there back to this trip rather than a blank start.
  if (!user) {
    const again = `/bookings/new?trip=${encodeURIComponent(tripId)}${tierId ? `&package=${encodeURIComponent(tierId)}` : ""}`;
    redirect(`/login?next=${encodeURIComponent(again)}`);
  }

  // Only an account with a confirmed email books. Supabase's "Confirm email"
  // setting already means an unconfirmed account never gets a session, but that
  // is a dashboard switch; this is the control in code, so a setting changed
  // later (or anonymous sign-ins turned on) can never let a throwaway address
  // hold a bed. Security review, 27 September 2026.
  if (!user.email_confirmed_at || user.is_anonymous) {
    // Back to this trip, not the picker, which now lists more than one.
    redirect(`/login?error=email_not_confirmed&next=${encodeURIComponent(`/bookings/new?trip=${encodeURIComponent(tripId)}`)}`);
  }

  // A legitimate customer books a handful of trips a year at most — this
  // is generous headroom for real usage while still blocking a scripted
  // loop hammering tier capacity / creating Stripe PaymentIntents. Ahead of
  // the open check below, since that one can look up a discount code. This
  // and the other checkout limits fail closed (lib/rate-limit.ts): a flood
  // that knocks the database over must not also switch them off.
  const allowed = await checkRateLimit(`booking:${user.id}`, 10, 60 * 60, FAIL_CLOSED);
  if (!allowed) {
    checkoutError("rate_limited", back);
  }

  // Bookings are not open yet. Checked here as well as in the UI, because a
  // hidden button is presentation, not a control: this action is a POST
  // endpoint that anyone can call directly. /bookings/new shows its "opens
  // soon" state whenever this is false, so that is where this goes. During the
  // list's head start, a list member's early-access cookie counts as open, and
  // so does a live discount code (a giveaway winner, lib/early-access.ts).
  if (!(await bookingsOpenForViewer(postedCode, user.id))) {
    redirect("/bookings/new?error=closed");
  }

  // Past the last close on any line (lib/signup-deadline.ts) nothing new is
  // booked, on any departure; a departure past its own close is refused once
  // its date is read, below. The pages say so too; this is the control, for a
  // form left open across the deadline or a direct POST. Existing bookings,
  // their balances and installments are untouched.
  if (signupsClosed()) {
    checkoutError("signups_closed", { tripId });
  }

  // Re-fetch the tier server-side rather than trusting a client-supplied
  // price, and confirm it still belongs to a published trip (RLS enforces
  // this too, but the explicit filter makes the intent clear and gives a
  // clean "no longer available" error instead of an RLS-shaped one).
  const { data: tier, error: tierError } = await supabase
    .from("tiers")
    .select("id, name, price, trip_id, group_exclusive, trips!inner(status, name, start_date, destination)")
    .eq("id", tierId)
    .eq("trip_id", tripId)
    .eq("trips.status", "published")
    .single();

  if (tierError || !tier) {
    checkoutError("unavailable", { tripId, groupCode: requestedGroupCode });
  }
  // This departure's own close: December's on 14 November, January's on 4
  // December (Carter, 29 October 2026), spring break's in BOOKINGS_CLOSE_BY_START.
  if (departureClosed(tier.trips.start_date)) {
    checkoutError("signups_closed", { tripId });
  }


  // Test trips are published so the sandbox can book them, and hidden
  // everywhere else. Hiding them is the page's job; this is the control, since
  // a direct POST with a test tier's id would otherwise book one on the live
  // site and take real money for a trip that does not exist.
  if (isTestTrip(tier.trips.name) && !CHECKOUT_SANDBOX) {
    checkoutError("unavailable", back);
  }

  // The same for a departure whose payment dates are still placeholders: the
  // pages hide it (lib/trips.ts), and this keeps a direct POST from scheduling
  // real charges on dates nobody agreed to.
  if (!scheduleConfirmed(tier.trips.start_date) && !CHECKOUT_SANDBOX) {
    checkoutError("unavailable", back);
  }

  // The sandbox runs on Stripe test keys against the live database, so it books
  // test trips with test accounts and nothing else. A real account here would
  // have its live Stripe customer replaced by a test one (lib/customers.ts), and
  // its real installments would lose their card; a real trip would lose a real bed.
  if (CHECKOUT_SANDBOX && !(isTestTrip(tier.trips.name) && isTestEmail(user.email))) {
    checkoutError("unavailable", back);
  }

  // A trip that leaves today, or has left, takes no new bookings. The pages
  // show it as closed (lib/trips.ts); this is the control, for the same reason
  // as the open check above. Mountain Time, where Telluride is, not the
  // server's UTC. Spring break reads it too: Punta Cana is a few hours ahead,
  // which matters only on the day of departure, and those weeks close a month
  // before it. Only new bookings: an existing booking's balance and
  // installments are not touched by this.
  if (hasDeparted(tier.trips.start_date)) {
    checkoutError("departed", { tripId });
  }

  // Close to its balance date a departure is paid in full at booking
  // (PAY_IN_FULL_FROM_BY_START, lib/installments.ts): December from 11
  // November. The page offers only that plan by then; a form rendered before
  // midnight that still says deposit is charged in full, which the payment
  // step states plainly before the card is confirmed.
  const chosenPlan: PaymentPlan = mustPayInFull(tier.trips.start_date) ? "full" : requestedPlan;

  /*
   * Paying in full takes PAY_IN_FULL_DISCOUNT off the price, and the
   * discounted figure becomes the booking's total_amount: that is the price
   * this traveler agreed to, and there is no other column to put a discount
   * in. deposit_amount is still recorded for a pay-in-full booking, as the
   * share of what they paid that the Terms treat as the non-refundable
   * deposit. Nothing is scheduled against it.
   *
   * A discount code comes off after that, so the two stack. The deposit is
   * the flat DEPOSIT_AMOUNT whatever the code, so a code comes off the
   * balance. The code is claimed on the booking further down, once the
   * booking exists; this read only prices it.
   */
  // Booking/payment writes use the service role: RLS intentionally has no
  // INSERT policy for these tables (see the booking_checkout_rls_policies
  // migration), since payment-relevant rows should never be writable
  // directly by an authenticated client.
  const admin = createAdminClient();

  /*
   * One live checkout per traveler. An unpaid checkout holds a bed (or, on a
   * penthouse, the whole claim) for 30 minutes, and each account used to be
   * able to hold one on every package at once. Starting a checkout now lets go
   * of this traveler's unpaid ones on other packages first; the same package
   * is carried on or released below as ever. Someone booking a friend's place
   * does it from the friend's account, so nobody needs two at once.
   */
  if (!(await releaseOwnPendingElsewhere(admin, user.id, tierId))) {
    checkoutError("payment_moving", back);
  }

  /*
   * Who referred this booking (lib/referral.ts). An ambassador's code typed
   * into the discount box is moved to Referred by rather than refused, since
   * the ambassador playbook told friends to use that box; the page moves it
   * the same way when the code is applied there. With both boxes holding one,
   * Referred by wins and the discount box's ambassador code is dropped.
   *
   * A code in Referred by that is not a live ambassador code sends the
   * traveler back to fix or clear it, before anything is made. It came from a
   * ?ref= link when the box says it was filled from one and the cookie holds
   * the same code; anything else was typed. The cookie keeps a page from
   * claiming a link it never had; the box keeps a code typed by someone who
   * once followed the same link from being called a link.
   *
   * Spring break was "just a tracking thing" (Carter, 10 November 2026), and
   * still is for every ambassador: their code in either box is the credit and
   * takes nothing off, the twenty set to $400 off for Telluride included
   * (lookupAmbassadorCode). The one discount it takes is a code made for its
   * weeks (ATO, 9 December 2026: trip_ids, discountCodeIsForTrip); any other
   * code in its discount box is refused below, as an unknown one is on
   * Telluride. Telluride's codes work exactly as they always have.
   */
  const springBreak = lineForDestination(tier.trips.destination).id === "spring-break";
  let discountCode = postedCode;
  let referralCode = postedReferral;

  /*
   * The no-deposit code (lib/deposit-waiver.ts) goes in a field of its own,
   * but a link's ?code= posts it in the discount box, and on spring break,
   * which had no discount box when it ran, it may be typed under Ambassador
   * code. Either
   * way it is moved out to the waiver before the boxes are read as a discount
   * or a credit, and it is never either.
   */
  let waiverCode = postedWaiver;
  if (discountCode && (discountCode === waiverCode || (!waiverCode && (await isDepositWaiverCode(admin, discountCode))))) {
    waiverCode = discountCode;
    discountCode = null;
  }
  if (referralCode && (referralCode === waiverCode || (!waiverCode && (await isDepositWaiverCode(admin, referralCode))))) {
    waiverCode = referralCode;
    referralCode = null;
  }
  // Back without the waiver, with the other boxes as they really were.
  const noWaiver = { tripId, tierId, groupCode: requestedGroupCode, discountCode, referralCode };

  /*
   * Only on the deposit plan: paying in full has no deposit to waive, and the
   * code is then set aside, unclaimed. On the deposit plan it must be usable
   * on this trip, by this traveler, now, or the traveler goes back with a
   * sentence saying why (expired after Friday, spring break only, used up) and
   * the $100 deposit in the figures. Claimed below, once the booking exists.
   */
  if (chosenPlan === "deposit" && waiverCode) {
    const status = await depositWaiverStatus(admin, waiverCode, tripId, user.id);
    if (status !== "ok") {
      checkoutError(waiverErrorCode(status), noWaiver);
    }
  }

  if (discountCode && (await lookupReferralFor(admin, discountCode, springBreak))) {
    referralCode = referralCode ?? discountCode;
    discountCode = null;
  }
  const referral = referralCode ? await lookupReferralFor(admin, referralCode, springBreak) : null;
  if (referralCode && !referral) {
    checkoutError("referral_invalid", { ...back, referralCode: "" });
  }
  const referralSource = referral
    ? attributionSource(referral.code, formData.get("referral_from"), await referralCodeFromCookie())
    : "typed";

  let discount = 0;
  // A code that checks out but takes nothing off: one whose discount has
  // ended (discount_ends_at, lib/discount-codes.ts). It is still claimed
  // below, at $0, because the claim is what credits the booking to the
  // ambassador whose code it is. (An ambassador's own $0 code never gets
  // here: it was moved to Referred by above.) Nothing else sees it: the
  // total, the deposit, the installments and the card form are the same as
  // with no code, and the PaymentIntent carries it only in its metadata.
  let creditsOnly = false;
  if (discountCode) {
    // Codes are checked per IP on the booking page; this caps guessing through
    // the action itself, where each account would otherwise get its own tries.
    // Not for a $100 offer code, which nobody needs to guess (anyone can have
    // one for an email address): counted, a campus network sharing one address
    // could spend the cap, and the page would put the code from the visitor's
    // cookie straight back on the next try (lib/code-offer-server.ts).
    if (
      !isOfferCode(discountCode) &&
      !(await checkRateLimit(`discount-claim-ip:${await clientIp()}`, 20, 60 * 60, FAIL_CLOSED))
    ) {
      checkoutError("rate_limited", noCode);
    }
    // For this package: a code can be for one package only, or take a share
    // of its price (lib/discount-codes.ts). On spring break, only a code made
    // for this week.
    const amount = await discountCodeAmount(admin, discountCode, user.id, tier.id);
    if (amount === null || (springBreak && !(await discountCodeIsForTrip(admin, discountCode, tier.trip_id)))) {
      checkoutError("discount_code_invalid", noCode);
    }
    discount = amount;
    creditsOnly = amount === 0;
  }

  /*
   * The new-account credit (lib/welcome-credit.ts): off every account's first
   * trip for its first 24 hours, with no code to type. Looked up after this
   * traveler's other checkouts were let go above, so none of those can be
   * holding it. Recorded on the booking below, which is what marks it spent
   * once money moves.
   *
   * It does not combine with a discount code: with both, the bigger one comes
   * off (creditOrCode, which the booking page used for its figures too). A
   * code set aside is not claimed, so it stays unused.
   */
  const applied = creditOrCode(discount, (await welcomeCreditFor(admin, user))?.amount ?? 0);
  const credit = applied.credit;
  discount = applied.code;
  const claimCode = discount > 0 || creditsOnly ? discountCode : null;

  const listTotal = chosenPlan === "full" ? computePayInFullAmount(tier.price) : tier.price;
  const totalAmount = applyDiscount(listTotal, discount + credit);
  // No deposit (checked above): $0 down and the whole price as the balance. A
  // booking a code makes free has no deposit to waive and goes the free way.
  const waived = chosenPlan === "deposit" && waiverCode !== null && totalAmount > 0;
  const depositAmount = waived ? 0 : computeDepositAmount(totalAmount);
  // A code that leaves no more than the $100 deposit to pay makes the deposit
  // the whole price, with nothing to schedule after it, and the booking would
  // sit at deposit_paid owing nothing. That checkout is a payment in full.
  const plan: PaymentPlan = chosenPlan === "deposit" && !waived && depositAmount >= totalAmount ? "full" : chosenPlan;
  const chargeAmount = plan === "full" ? totalAmount : depositAmount;
  const chargeCents = Math.round(chargeAmount * 100);

  // A code that takes the whole price off, deposit and all (ELLISCOMPUSC):
  // nothing for Stripe to take, so no Stripe customer and no card form. The
  // booking is made and the code claimed as for any other, and the payment
  // step confirms it with the terms alone (confirmFreeBooking). Only a code
  // can do this; the credit is never worth a whole trip.
  const free = totalAmount === 0 && claimCode !== null;

  // Stripe will not take less than 50 cents. Otherwise only reachable with a
  // tier priced at or under the pay-in-full discount, which is a data-entry
  // slip, not a free trip. With no deposit nothing is taken now, and it is the
  // balance, the whole price, that has to clear the minimum.
  if (!free && (waived ? Math.round(totalAmount * 100) < 50 : chargeCents < 50)) {
    checkoutError("not_payable_online", back);
  }

  /*
   * One live checkout per traveler per package.
   *
   * A pending booking holds a bed, and on a penthouse its group's claim, for
   * 30 minutes. If a second submit made a second pending booking, one account
   * could keep a bed or a whole penthouse held indefinitely by starting a new
   * checkout just before the last one lapsed, without ever paying. So a
   * traveler's earlier pending booking on this tier is either carried on or
   * released, never left alongside a new one:
   *
   *   - still within its 30 minutes, and for the same group (or no code was
   *     typed), it is carried on: same booking, same hold, same created_at, so
   *     the hold is never extended. If the plan changed, its card form is
   *     replaced below.
   *   - past its 30 minutes, or for a different group code, it is released
   *     (its card form cancelled at Stripe, then the booking undone), and a
   *     new booking has to win its place from the trigger like anyone else's.
   *
   * One whose payment is already moving money cannot be released, and then
   * nothing new is started: the traveler waits for that one to settle.
   */
  const own = await ownPendingCheckouts(admin, user.id, tierId);
  let carried: OwnPending | null = null;
  for (const earlier of own) {
    if (!carried && !isStalePending(earlier) && sameGroup(earlier.group_code, requestedGroupCode)) {
      carried = earlier;
      continue;
    }
    if (!(await releasePendingCheckout(admin, earlier.id))) {
      checkoutError("payment_moving", back);
    }
  }

  // A second press of the same button, or the back button and Pay again:
  // the carried booking's card form is still open for this exact charge, so
  // the traveler goes back to it rather than getting a second one.
  if (carried && !waived) {
    const open = await openCheckoutIntent(carried);
    if (open?.status === "open" && paymentKindOf(open.intent) === plan && open.intent.amount === chargeCents) {
      redirect(`/bookings/${carried.id}/pay`);
    }
    if (open?.status === "moving") {
      checkoutError("payment_moving", back);
    }
  }
  // The same for a checkout with no deposit, whose card form is a SetupIntent:
  // still open for the same booking at the same price, it is the one to go back to.
  if (carried && waived) {
    const open = await openSetupIntent(carried);
    if (
      open === "open" &&
      Number(carried.deposit_amount) === 0 &&
      Math.round(Number(carried.total_amount) * 100) === Math.round(totalAmount * 100)
    ) {
      redirect(`/bookings/${carried.id}/pay`);
    }
    if (open === "moving") {
      checkoutError("payment_moving", back);
    }
  }

  let groupCode: string | null = carried?.group_code ?? null;
  if (!carried) {
    /*
     * A penthouse (a group-exclusive tier) is bought out by one friend group:
     * once someone holds it, only their group code gets in. The
     * check_tier_capacity trigger is what enforces that, race-safely; this is
     * the read ahead of it, so the usual case gets a plain message and sends
     * nothing to Stripe. See lib/tier-claims.ts for what "holds" means.
     *
     * A traveler rebooking their own penthouse left the code box empty, and
     * resolveGroupCode would mint them a fresh code that their own booking then
     * locks out. So with no code typed, their own PAID booking on this tier
     * supplies it. Not an unpaid one: their fresh checkout is carried on above
     * instead, and a lapsed one holds nothing and must not be revived.
     */
    let groupCodeToUse = requestedGroupCode;
    if (tier.group_exclusive) {
      const penthouseClaim = (await getTierClaims(admin, [tierId])).get(tierId);
      if (penthouseClaim && !groupCodeToUse) {
        groupCodeToUse = await ownPaidGroupCode(admin, user.id, tierId);
      }
      if (penthouseClaim && !claimMatches(penthouseClaim, groupCodeToUse)) {
        redirectTierClaimed(tripId, tier);
      }
    }

    const groupCodeResult = await resolveGroupCode(admin, tripId, groupCodeToUse);
    if ("error" in groupCodeResult) {
      checkoutError("group_code_not_found", back);
    }
    groupCode = groupCodeResult.code;

    // A day's worth of unpaid checkouts. Each one holds a bed (or a penthouse)
    // for 30 minutes, so without this one account could hold a place all day
    // by starting a fresh checkout every half hour. Six is several honest
    // false starts; counted only when a new booking is about to be made.
    if (!(await checkRateLimit(`pending-booking:${user.id}`, 6, 24 * 60 * 60, FAIL_CLOSED))) {
      checkoutError("daily_limit", back);
    }
    // And per network, because the per-account cap alone is beaten by making
    // more accounts: a handful of throwaway accounts could otherwise keep a
    // penthouse "claimed" all day without ever paying. Generous, because a
    // whole dorm or campus can share one address and a group of friends books
    // from the same wifi.
    if (!(await checkRateLimit(`pending-booking-ip:${await clientIp()}`, 20, 24 * 60 * 60, FAIL_CLOSED))) {
      checkoutError("daily_limit", back);
    }
  }

  // Before the booking exists, not after: this is the Stripe call most likely
  // to fail (an account carrying a customer id Stripe does not know, or Stripe
  // being unreachable), and failing here leaves nothing behind. Failing after
  // the insert used to strand a pending booking holding a place in the tier
  // with no card form.
  //
  // setup_future_usage (below) attaches the payment method used here to this
  // Customer on success, so the installment cron can charge it off-session
  // later.
  let stripeCustomerId = "";
  if (!free) {
    try {
      stripeCustomerId = await getOrCreateStripeCustomerId(admin, { id: user.id, email: user.email! });
    } catch (err) {
      console.error(`createBooking: no Stripe customer for user ${user.id}: ${err instanceof Error ? err.message : err}`);
      checkoutError("checkout_failed", back);
    }
  }

  let bookingId: string;
  if (carried) {
    // The plan (or the price) changed on a checkout still inside its hold.
    // The old card form is stopped first, so it cannot also be paid, then the
    // booking takes the new figures. Its created_at, and so its hold, stay.
    if (!(await cancelCheckoutIntents(admin, carried.id))) {
      checkoutError("payment_moving", back);
    }
    const { data: updated } = await admin
      .from("bookings")
      // credit_amount too, so a checkout re-priced after its credit ran out
      // stops claiming one.
      // stripe_setup_intent_id too: a no-deposit card form was cancelled with
      // the rest above, and a new one is opened below if it is still wanted.
      .update({ total_amount: totalAmount, deposit_amount: depositAmount, credit_amount: credit, stripe_setup_intent_id: null })
      .eq("id", carried.id)
      .eq("status", "pending")
      .select("id")
      .maybeSingle();
    // Paid or cancelled in the meantime: the bookings page says which.
    if (!updated) redirect("/bookings");
    bookingId = carried.id;
  } else {
    const { data: booking, error: bookingError } = await admin
      .from("bookings")
      .insert({
        user_id: user.id,
        trip_id: tripId,
        tier_id: tierId,
        status: "pending",
        total_amount: totalAmount,
        deposit_amount: depositAmount,
        group_code: groupCode,
        credit_amount: credit,
        // sms_consent and its evidence columns are left to their defaults (false
        // and null). The opt-in lives on the trip page now; see
        // app/trip/[bookingId]/actions.ts.
      })
      .select("id")
      .single();

    if (bookingError?.message === "tier_at_capacity") {
      checkoutError("sold_out", { tripId, groupCode: requestedGroupCode });
    }

    // Another group took the penthouse between the read above and this insert.
    if (bookingError?.message === "tier_claimed") {
      redirectTierClaimed(tripId, tier);
    }

    if (bookingError || !booking) {
      throw new Error(bookingError?.message ?? "Failed to create booking");
    }

    /*
     * The check above cannot see a twin submitted in the same instant, since
     * neither booking exists when the other looks. So each one looks again now
     * that it exists: if an earlier pending booking by this traveler, for this
     * tier, was made in the last minute, this one is the duplicate. It is
     * deleted (it has no payment or acceptance yet, so nothing is lost) and
     * the traveler goes to the earlier one's card form. Whichever was inserted
     * first is never the one that backs off, so at least one always survives.
     */
    const twin = await earlierTwin(admin, { userId: user.id, tierId, bookingId: booking.id });
    if (twin) {
      await admin.from("bookings").delete().eq("id", booking.id).eq("status", "pending");
      // A free twin never gets a card form to wait for.
      redirect(free || (await waitForCheckoutRow(admin, twin)) ? `/bookings/${twin}/pay` : "/bookings");
    }
    bookingId = booking.id;
  }

  /*
   * The discount code, claimed now that the booking exists. The claim locks
   * the code, so if someone else took its last use since the read above, this
   * is where it shows, before any card form exists: the booking is undone and
   * the traveler goes back with the code taken out. The amount must also be
   * the one the total was worked out with (a code edited in between is sent
   * round again rather than charged at a figure nobody saw).
   *
   * A carried booking re-priced without a code (or with one set aside for
   * the credit) has any earlier one dropped, which frees it.
   */
  if (claimCode) {
    const claim = await claimDiscountCode(admin, claimCode, bookingId);
    if (!claim.ok || claim.amount !== discount) {
      await abandonPendingBooking(admin, bookingId);
      checkoutError(claim.ok || claim.reason === "invalid" ? "discount_code_invalid" : "discount_code_used", noCode);
    }
  } else if (carried) {
    await dropDiscountCode(admin, bookingId, "discount");
  }

  // The referral, beside the discount: its own redemption row, of kind
  // attribution (lib/referral.ts). It takes nothing off, so a claim that
  // fails here (the code switched off in the last moment) costs the traveler
  // nothing and is not worth undoing their booking for. It is logged, and the
  // team can add it from /admin/ambassadors.
  if (referral?.free) {
    const claim = await claimDiscountCode(admin, referral.code, bookingId, referralSource);
    if (!claim.ok) {
      console.error(`createBooking: booking ${bookingId} could not be credited to ${referral.code} (${claim.reason})`);
    }
  } else if (referral) {
    // Spring break only: an ambassador's money-off code (the $400 ones), which
    // took nothing off above. claim_discount_code would record it as a discount
    // at $400, and lib/ambassadors.ts credits an ambassador by kind 'attribution'
    // alone, so it is written as the credit, at $0, as /admin/ambassadors writes
    // one by hand.
    const { error: creditError } = await admin.from("discount_redemptions").upsert(
      { booking_id: bookingId, code: referral.code, amount: 0, kind: "attribution", source: referralSource },
      { onConflict: "booking_id,kind" },
    );
    if (creditError) {
      console.error(`createBooking: booking ${bookingId} could not be credited to ${referral.code}: ${creditError.message}`);
    }
  } else if (carried) {
    await dropDiscountCode(admin, bookingId, "attribution");
  }

  // The no-deposit code, a third redemption row of its own kind beside those
  // two (lib/deposit-waiver.ts), so its uses can be counted. Claimed under the
  // code's lock: if it expired, or its last use went, since the check above,
  // the booking is undone and the traveler goes back without it.
  if (waived) {
    const claim = await claimDepositWaiver(admin, waiverCode!, bookingId);
    if (!claim.ok) {
      await abandonPendingBooking(admin, bookingId);
      checkoutError(claim.reason === "used" ? "deposit_code_used" : "deposit_code_invalid", noWaiver);
    }
  } else if (carried) {
    await dropDiscountCode(admin, bookingId, "deposit_waiver");
  }

  // Nothing to charge: straight to the payment step, which asks for the terms
  // and confirms the booking (see `free` above). A carried booking's old card
  // form was cancelled above, so it cannot be paid as well.
  if (free) {
    redirect(`/bookings/${bookingId}/pay`);
  }

  /*
   * Everything from here to the redirect either all happens or is undone, so
   * a failure part-way never leaves a pending booking holding a place in the
   * tier with no card form behind it. The undo is abandonPendingBooking.
   *
   * No acceptance is written here. It is recorded on the payment step, by
   * acceptTermsForBooking, after the traveler ticks the one box there and
   * before their card is confirmed, so a booking abandoned before that point
   * has nothing to agree to and nothing to keep.
   *
   * setup_future_usage attaches the card to the Customer on success, so the
   * cron can charge installments off-session later. No separate SetupIntent is
   * needed, since a real amount is being charged right now (a SetupIntent is
   * for saving a card with no charge). A payment in full has no later
   * charges, so its card is not kept.
   *
   * Which payment methods each plan offers (13 October 2026):
   *
   *   - The deposit plan is card only, named explicitly. With automatic
   *     payment methods, Stripe offers everything turned on in the Dashboard
   *     that can be saved for later, which includes Klarna, Cash App Pay,
   *     Amazon Pay and Link, and the cron would then charge the installments
   *     to whichever was saved. Apple Pay and Google Pay are cards, so they
   *     still show.
   *   - Paying in full keeps automatic payment methods, so whatever the
   *     Dashboard has on appears, Klarna included. Klarna is a one-time
   *     payment here: Klarna pays Outrider the whole amount and collects from
   *     the traveler itself. Turning a method on or off in the Dashboard is
   *     all it takes to change this list. Paying off a deposit booking's whole
   *     balance later gets the same list (startBalancePayment).
   */
  /*
   * No deposit: nothing is charged now, so the card form is a SetupIntent,
   * which saves the card to the Customer for the cron to charge off-session on
   * the balance date (usage off_session), the way setup_future_usage does on a
   * deposit. Card only, like the deposit, so the installments always come off
   * a card. Its id goes on the booking (there is no payment row: no money), and
   * handleSetupIntentSucceeded (lib/payments.ts) confirms the booking once a
   * card is saved on it. All or nothing, as below.
   */
  if (waived) {
    let setupIntent: Stripe.SetupIntent | undefined;
    try {
      // Per booking and per card form, as the PaymentIntent's key: a carried
      // booking's earlier forms (a deposit row, a cancelled SetupIntent) make
      // the next key a new one.
      const attempt = carried ? `${carried.payments.filter(isCheckoutRow).length}-${carried.stripe_setup_intent_id ?? "none"}` : "0";
      setupIntent = await getStripe().setupIntents.create(
        {
          customer: stripeCustomerId,
          usage: "off_session",
          payment_method_types: ["card"],
          metadata: {
            bookingId,
            userId: user.id,
            kind: "deposit_waiver",
            depositCode: waiverCode!,
            ...(claimCode ? { discountCode: claimCode } : {}),
            ...(referral ? { referralCode: referral.code } : {}),
          },
        },
        { idempotencyKey: `checkout-setup-${bookingId}-${attempt}` },
      );
      const { data: stamped, error: stampError } = await admin
        .from("bookings")
        .update({ stripe_setup_intent_id: setupIntent.id })
        .eq("id", bookingId)
        .eq("status", "pending")
        .select("id")
        .maybeSingle();
      if (stampError || !stamped) throw new Error(stampError?.message ?? "booking is no longer pending");
    } catch (err) {
      console.error(`createBooking: booking ${bookingId} (no deposit) could not be set up: ${err instanceof Error ? err.message : err}`);
      if (setupIntent) {
        await getStripe()
          .setupIntents.cancel(setupIntent.id)
          .catch(() => undefined);
      }
      await abandonPendingBooking(admin, bookingId);
      checkoutError("checkout_failed", back);
    }
    redirect(`/bookings/${bookingId}/pay`);
  }

  let paymentIntent: Stripe.PaymentIntent | undefined;
  try {
    // metadata.kind is how the webhook tells a deposit from a payment in full
    // (see paymentKindOf in lib/payments.ts). bookingStatus is the status this
    // path saw before creating the intent, which lib/overpayment.ts relies on to
    // tell money taken on a live booking from money taken on a cancelled one.
    //
    // The idempotency key is per booking and per card form, so a retried
    // request (a network retry inside the Stripe SDK, say) gets the same intent
    // back rather than a second one, while a carried booking whose earlier form
    // was cancelled gets a fresh one rather than the cancelled one replayed.
    const attempt = carried ? carried.payments.filter(isCheckoutRow).length : 0;
    paymentIntent = await getStripe().paymentIntents.create(
      {
        amount: chargeCents,
        currency: "usd",
        customer: stripeCustomerId,
        ...(plan === "deposit"
          ? { setup_future_usage: "off_session" as const, payment_method_types: ["card"] }
          : { automatic_payment_methods: { enabled: true } }),
        // discountCode is for anyone reading the payment in the Stripe
        // dashboard; nothing in the app reads it back.
        metadata: {
          bookingId,
          userId: user.id,
          kind: plan,
          bookingStatus: "pending",
          ...(claimCode ? { discountCode: claimCode } : {}),
          ...(referral ? { referralCode: referral.code } : {}),
          ...(credit > 0 ? { newAccountCredit: String(credit) } : {}),
        },
      },
      { idempotencyKey: `checkout-${bookingId}-${chargeCents}${attempt > 0 ? `-${attempt}` : ""}` },
    );

    const { error: paymentError } = await admin.from("payments").insert({
      booking_id: bookingId,
      stripe_payment_intent_id: paymentIntent.id,
      amount: chargeAmount,
      status: "pending",
    });

    if (paymentError) {
      // A twin submit on the same carried booking got the same intent from
      // Stripe and wrote its row first. That row is this one's card form.
      const { data: existing } = await admin
        .from("payments")
        .select("id")
        .eq("stripe_payment_intent_id", paymentIntent.id)
        .maybeSingle();
      if (!existing) throw new Error(paymentError.message);
    }
  } catch (err) {
    console.error(`createBooking: booking ${bookingId} could not be set up: ${err instanceof Error ? err.message : err}`);
    // An intent with no row has no page to pay it on, so it must not stay
    // payable. Cancelled before the booking goes, so a form somehow already
    // open cannot take money for a booking that no longer holds a place.
    if (paymentIntent) {
      await getStripe()
        .paymentIntents.cancel(paymentIntent.id)
        .catch(() => undefined);
    }
    await abandonPendingBooking(admin, bookingId);
    checkoutError("checkout_failed", back);
  }

  redirect(`/bookings/${bookingId}/pay`);
}

export type AcceptTermsResult =
  | { ok: true }
  /** `href`, when set, is where the traveler should go next (a released checkout). */
  | { ok: false; message: string; href?: string };

/**
 * Records that the traveler agreed to the Terms and the Assumption of Risk,
 * from the one box on the payment step.
 *
 * CheckoutForm calls this after Stripe has validated the card fields and
 * before it confirms the payment, and does not confirm if this fails. That
 * order is the point: no card is charged against a booking with no record of
 * what its traveler agreed to. The webhook checks the same thing afterwards
 * and logs loudly if it ever finds a payment without one (lib/payments.ts).
 *
 * Idempotent. A retry after a declined card, a second tab, or a double press
 * finds the rows already written and returns ok without writing again; the
 * rows are append-only evidence of the versions in force at the first tick.
 * The table's unique (booking_id, document_slug) catches a race between two
 * presses, and the loser reads the winner's rows and returns ok too.
 */
export async function acceptTermsForBooking(bookingId: string): Promise<AcceptTermsResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, message: "Your session has ended. Log in again to finish paying." };
  }

  if (!(await checkRateLimit(`accept:${user.id}`, 30, 60 * 60, FAIL_CLOSED))) {
    return { ok: false, message: "Too many attempts. Please try again in a bit." };
  }

  // Through the traveler's own client, so RLS ("Users can view own bookings")
  // is what proves the booking is theirs: someone else's id comes back empty.
  const { data: booking } = await supabase
    .from("bookings")
    .select("id, status")
    .eq("id", bookingId)
    .maybeSingle();

  if (!booking) {
    return { ok: false, message: "We couldn't find that booking. Reload the page and try again." };
  }
  // Only a booking still waiting on its first payment is agreed to here.
  if (booking.status !== "pending") {
    return { ok: false, message: "This booking isn't waiting for payment anymore. Reload the page." };
  }

  // The last server step before the card is confirmed, so the place to catch a
  // checkout left open past its 30-minute hold whose bed or penthouse has gone
  // since (lib/stale-checkout.ts). Before the acceptance shortcut below, which
  // a retry would otherwise take straight past this.
  const stale = await recheckStaleCheckout(createAdminClient(), booking.id);
  if (!stale.ok) {
    return { ok: false, message: staleCheckoutMessage(stale.reason), href: chooseAgainPath(stale.tripId) };
  }

  // The control behind the payment step's redirect to ../details: no card is
  // confirmed on a booking nobody is named on. No href, since nothing was
  // released; the traveler fixes it and comes back to the same form.
  const { data: identity } = await createAdminClient()
    .from("traveler_details")
    .select("submitted_at")
    .eq("booking_id", booking.id)
    .maybeSingle();
  if (!identity) {
    return {
      ok: false,
      message: "We need your traveler details before you pay, so nothing was charged. Go back a step to add them.",
    };
  }

  if (await hasAcceptedAll(booking.id)) return { ok: true };

  try {
    await recordAcceptance({ bookingId: booking.id, userId: user.id });
    return { ok: true };
  } catch (err) {
    // A concurrent press may have written them first, which is success.
    if (await hasAcceptedAll(booking.id)) return { ok: true };
    console.error(`acceptTermsForBooking(${booking.id}): ${err instanceof Error ? err.message : err}`);
    return {
      ok: false,
      message: "We couldn't record your agreement, so nothing was charged. Please try again.",
    };
  }
}

/**
 * Confirms a booking its code pays for in full (see `free` in createBooking),
 * from the one box on its payment step. There is no card, so this is the
 * whole of what CheckoutForm and the webhook do between them for a paid one:
 * the agreement first (acceptTermsForBooking, which also proves the booking is
 * the traveler's, still pending, inside or rechecked past its hold, and has a
 * traveler named on it), then the booking moved to paid_in_full under the
 * code's lock, then the confirmation email.
 *
 * If the code has gone in the meantime (its other use taken while this
 * checkout sat past its hold, or switched off), the checkout is let go and
 * the traveler sent to choose again, as a stale one is.
 */
export async function confirmFreeBooking(bookingId: string): Promise<AcceptTermsResult> {
  const accepted = await acceptTermsForBooking(bookingId);
  if (!accepted.ok) return accepted;

  const admin = createAdminClient();
  const result = await confirmFreeBookingRow(admin, bookingId);
  if (!result.ok) {
    const { data: booking } = await admin
      .from("bookings")
      .select("trip_id, total_amount")
      .eq("id", bookingId)
      .maybeSingle();
    // Not a $0 booking at all (a form posted at a priced one): its card form
    // is still good, so nothing is let go.
    if (!booking || Number(booking.total_amount) !== 0) {
      return { ok: false, message: "This booking has a price to pay. Reload the page." };
    }
    await releasePendingCheckout(admin, bookingId);
    return {
      ok: false,
      message:
        result.reason === "used"
          ? "That code has been used up since you started, so this booking couldn't be confirmed. Nothing was charged."
          : "That code no longer works, so this booking couldn't be confirmed. Nothing was charged.",
      href: chooseAgainPath(booking.trip_id),
    };
  }

  // A send that fails here is retried by the daily post-booking sweep, as a
  // paid booking's is; the claim keeps it to one email either way.
  await settleFreeBooking(admin, bookingId, result.confirmed);
  return { ok: true };
}

/*
 * An early payment toward a booking's balance, from the bookings page: either
 * everything still owed, or an amount the traveler types.
 *
 * This only creates the PaymentIntent and a `pending` row for it. Nothing
 * about the schedule changes here, because nothing has been paid yet: the
 * installments are reduced by the payment_intent.succeeded webhook once Stripe
 * says the money moved (settleBalancePayment in lib/payments.ts). The card
 * form itself is /bookings/[id]/balance/[paymentId].
 */
export async function startBalancePayment(formData: FormData) {
  const bookingId = String(formData.get("booking_id") ?? "");
  const mode = String(formData.get("mode") ?? "");
  const rawAmount = String(formData.get("amount") ?? "");

  if (mode !== "remaining" && mode !== "custom") {
    fail("invalid_mode");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  // Each submission creates a PaymentIntent, so this is capped the same way
  // createBooking is.
  const allowed = await checkRateLimit(`balance:${user.id}`, 10, 60 * 60, FAIL_CLOSED);
  if (!allowed) {
    fail("rate_limited");
  }

  // RLS ("Users can view own bookings") scopes this to the signed-in user, so
  // someone else's booking id comes back empty.
  const { data: booking } = await supabase
    .from("bookings")
    .select("id, status, total_amount")
    .eq("id", bookingId)
    .single();

  if (!booking || booking.status !== "deposit_paid") {
    fail("no_balance");
  }

  const admin = createAdminClient();

  // What is owed is worked out here from the payments that have cleared. The
  // figure the bookings page showed is never read back.
  const { data: payments } = await admin
    .from("payments")
    .select("status, amount")
    .eq("booking_id", booking.id);

  const owed = owedCents(booking.total_amount, payments ?? []);
  const stripe = getStripe();

  /*
   * Only one early payment is open on a booking at a time, and none while
   * money is already moving.
   *
   * One that is processing or has succeeded without its webhook landing, or an
   * installment the cron is charging right now, would make `owed` above out of
   * date, so this stops rather than offer the wrong figure. (One that has
   * succeeded is settled on the spot, so a refresh shows the right balance.)
   *
   * An open one from the last few minutes is reused rather than replaced: it
   * is nearly always this same traveler pressing the button twice, and the
   * second press should land on the same card form as the first, not open a
   * second one that could be paid as well. Anything older is cancelled at
   * Stripe, so its card form stops working, before a new one exists.
   */
  const { data: openRows } = await admin
    .from("payments")
    .select("id, stripe_payment_intent_id")
    .eq("booking_id", booking.id)
    .eq("status", "pending")
    .is("scheduled_date", null)
    .not("stripe_payment_intent_id", "is", null);

  const live: { rowId: string; intent: Stripe.PaymentIntent }[] = [];
  let moving = false;
  for (const row of openRows ?? []) {
    let intent: Stripe.PaymentIntent;
    try {
      intent = await stripe.paymentIntents.retrieve(row.stripe_payment_intent_id!);
    } catch {
      moving = true;
      break;
    }
    if (intent.status === "succeeded" || intent.status === "processing") {
      if (intent.status === "succeeded") await syncPaymentFromStripe(intent);
      moving = true;
    } else if (intent.status === "canceled") {
      await admin.from("payments").update({ status: "canceled" }).eq("id", row.id).eq("status", "pending");
    } else {
      live.push({ rowId: row.id, intent });
    }
  }

  if (moving || (await installmentInFlight(admin, booking.id))) {
    fail("payment_moving");
  }

  let cents: number;
  if (mode === "remaining") {
    cents = owed;
  } else {
    const parsed = parseAmountInput(rawAmount);
    if (parsed === null) {
      fail("invalid_amount");
    }
    cents = parsed;
  }

  const valid = validateBalanceAmount(cents, owed);
  if (!valid.ok) {
    fail(valid.code);
  }

  // Newest first: the one to reuse, if any, is the latest.
  live.sort((a, b) => b.intent.created - a.intent.created);
  // Reused only for the same figure. A different one gets a fresh intent, and
  // the old one is cancelled with the rest below rather than having its
  // amount changed: its card form may still be open in another tab showing the
  // old figure, and an intent whose amount moved underneath it would let that
  // form confirm a charge for an amount it never displayed. A cancelled
  // intent's form just stops working.
  const reuse = live.find(
    (l) => Date.now() - l.intent.created * 1000 < BALANCE_REUSE_WINDOW_MS && l.intent.amount === cents,
  );

  for (const l of live) {
    if (l === reuse) continue;
    if (!(await cancelOpenIntent(l.intent.id))) {
      fail("payment_moving");
    }
    await admin.from("payments").update({ status: "canceled" }).eq("id", l.rowId).eq("status", "pending");
  }

  if (reuse) {
    redirect(`/bookings/${booking.id}/balance/${reuse.rowId}`);
  }

  // A Stripe failure here (unreachable, or refusing the request) goes back to
  // the bookings page with a reason, like every other failure in this action,
  // rather than to an error page. Nothing exists yet that needs undoing.
  let paymentIntent: Stripe.PaymentIntent;
  try {
    const stripeCustomerId = await getOrCreateStripeCustomerId(admin, { id: user.id, email: user.email! });

    // No setup_future_usage: the installments that remain keep coming off the
    // card saved with the deposit, and this page says so. metadata.kind is what
    // routes the webhook to settleBalancePayment, and bookingStatus is read by
    // lib/overpayment.ts (see createBooking).
    //
    // Paying off everything still owed is one payment that ends the plan, so
    // it gets the same payment methods as paying in full at booking: automatic,
    // so Klarna shows (Carter, 13 October 2026: "$100 down, then Klarna for the
    // rest"). Klarna pays Outrider the whole balance at once, and the
    // installments it covers are cancelled by reconcileInstallments like any
    // early payment's. Any smaller amount is card only, like the deposit and
    // the installments: Klarna never pays part of a balance that a scheduled
    // card charge then finishes.
    //
    // The idempotency key catches two submits that both got past the reuse
    // check above because neither had written its row yet: for the same
    // booking and amount within the same couple of minutes, Stripe hands both
    // the one intent. Two submits either side of a bucket boundary still get two
    // intents; the check after the insert below handles those.
    paymentIntent = await stripe.paymentIntents.create(
      {
        amount: cents,
        currency: "usd",
        customer: stripeCustomerId,
        ...(cents === owed ? { automatic_payment_methods: { enabled: true } } : { payment_method_types: ["card"] }),
        metadata: { bookingId: booking.id, userId: user.id, kind: "balance", bookingStatus: booking.status },
      },
      { idempotencyKey: `balance-${booking.id}-${cents}-${Math.floor(Date.now() / BALANCE_IDEMPOTENCY_BUCKET_MS)}` },
    );
  } catch (err) {
    console.error(
      `startBalancePayment: could not start a payment on booking ${booking.id}: ${err instanceof Error ? err.message : err}`,
    );
    fail("start_failed");
  }

  const { data: row, error } = await admin
    .from("payments")
    .insert({
      booking_id: booking.id,
      stripe_payment_intent_id: paymentIntent.id,
      amount: fromCents(cents),
      status: "pending",
    })
    .select("id")
    .single();

  if (error || !row) {
    // Usually the twin of this submit got the same intent from Stripe and
    // wrote the row first (the column is unique). Its card form is this one's.
    const { data: existing } = await admin
      .from("payments")
      .select("id, status")
      .eq("stripe_payment_intent_id", paymentIntent.id)
      .maybeSingle();
    if (existing?.status === "pending") {
      redirect(`/bookings/${booking.id}/balance/${existing.id}`);
    }
    // No row means no page to pay it on, so the intent must not stay payable.
    // Unless the row exists in some other state, in which case the intent is
    // an older one Stripe replayed for this key and is already dealt with.
    if (!existing) await stripe.paymentIntents.cancel(paymentIntent.id).catch(() => undefined);
    fail("start_failed_retry");
  }

  /*
   * Checked again now that the row exists, for the races the checks above
   * cannot see because they ran before it did:
   *
   *   - The cron may have claimed an installment in between. It writes its
   *     claim and then looks for open early payments; this writes its row and
   *     then looks for claims. Whichever goes second sees the other, so the
   *     two can never both go ahead. If this one sees a claim, it stands down.
   *   - The booking may have been cancelled in between.
   *   - A near-simultaneous submit with a different amount may have opened its
   *     own form. The earlier of the two wins, and the later stands down and
   *     sends the traveler to the earlier one's form.
   */
  const [inFlight, { data: current }, earlier] = await Promise.all([
    installmentInFlight(admin, booking.id),
    admin.from("bookings").select("status").eq("id", booking.id).single(),
    earlierOpenBalancePayment(admin, booking.id, { rowId: row.id, intent: paymentIntent }),
  ]);

  if (inFlight || current?.status !== "deposit_paid" || earlier) {
    await stripe.paymentIntents.cancel(paymentIntent.id).catch(() => undefined);
    await admin.from("payments").update({ status: "canceled" }).eq("id", row.id).eq("status", "pending");
    if (earlier) redirect(`/bookings/${booking.id}/balance/${earlier}`);
    fail(current?.status !== "deposit_paid" ? "no_balance" : "payment_moving");
  }

  redirect(`/bookings/${booking.id}/balance/${row.id}`);
}

// A second press within this long lands on the first press's card form.
const BALANCE_REUSE_WINDOW_MS = 10 * 60 * 1000;

// The time bucket in the balance idempotency key. Short, so a traveler who
// comes back later for the same amount after that intent was cancelled is not
// handed the cancelled one again.
const BALANCE_IDEMPOTENCY_BUCKET_MS = 2 * 60 * 1000;

/**
 * Back to the package step with a reason, keeping the trip, the package and
 * the group code where they are known so the traveler lands where they were.
 * The reason is a code, which the page turns into words (lib/flash.ts); the
 * query string never carries a sentence. A plain function so TypeScript knows
 * it ends.
 */
function checkoutError(
  code: CheckoutErrorCode,
  where: {
    tripId?: string;
    tierId?: string;
    groupCode?: string | null;
    discountCode?: string | null;
    /** The Referred by box: a code to put back, or "" to come back with it cleared. */
    referralCode?: string | null;
    /** A no-deposit code to keep applied (lib/deposit-waiver.ts). */
    waiverCode?: string | null;
  } = {},
): never {
  const params = new URLSearchParams();
  if (where.tripId) params.set("trip", where.tripId);
  if (where.tierId) params.set("package", where.tierId);
  if (where.groupCode) params.set("group", where.groupCode);
  if (where.discountCode) params.set("code", where.discountCode);
  if (where.referralCode !== undefined && where.referralCode !== null) params.set("referred", where.referralCode);
  if (where.waiverCode) params.set("waiver", where.waiverCode);
  params.set("error", code);
  redirect(`/bookings/new?${params.toString()}`);
}

/**
 * Back to the package step when a penthouse is held by another group. Keeps
 * the trip and the package in the link so the traveler lands where they were,
 * with room to type the code; the page names the penthouse from the package.
 */
function redirectTierClaimed(tripId: string, tier: { id: string }): never {
  checkoutError("tier_claimed", { tripId, tierId: tier.id });
}

/**
 * The group code on this traveler's own PAID booking for this tier, if they
 * have one. Only their own rows are read, so this never hands anyone another
 * group's code. Unpaid ones are left out on purpose: a fresh one is carried on
 * by createBooking instead, and a lapsed one holds nothing and reviving its
 * code would let an unpaid checkout re-open a claim that had run out.
 */
async function ownPaidGroupCode(
  admin: ReturnType<typeof createAdminClient>,
  userId: string,
  tierId: string,
): Promise<string | null> {
  const { data } = await admin
    .from("bookings")
    .select("group_code")
    .eq("user_id", userId)
    .eq("tier_id", tierId)
    .in("status", ["deposit_paid", "paid_in_full"])
    .not("group_code", "is", null)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  return data?.group_code ?? null;
}

// How recent another pending booking has to be to count as a twin submit.
const TWIN_BOOKING_WINDOW_MS = 60 * 1000;

type OwnPending = {
  id: string;
  status: string;
  created_at: string;
  group_code: string | null;
  total_amount: number;
  deposit_amount: number;
  stripe_setup_intent_id: string | null;
  payments: { id: string; status: string; scheduled_date: string | null; stripe_payment_intent_id: string | null }[];
};

/**
 * Lets go of this traveler's unpaid checkouts on every package but this one
 * (see "One live checkout per traveler" in createBooking). False, with the
 * rest left alone, if one has a payment already moving and cannot be released.
 */
async function releaseOwnPendingElsewhere(
  admin: ReturnType<typeof createAdminClient>,
  userId: string,
  tierId: string,
): Promise<boolean> {
  const { data } = await admin
    .from("bookings")
    .select("id")
    .eq("user_id", userId)
    .eq("status", "pending")
    .neq("tier_id", tierId)
    .limit(20);
  for (const row of data ?? []) {
    if (!(await releasePendingCheckout(admin, row.id))) return false;
  }
  return true;
}

/** This traveler's pending bookings on this tier, oldest first. */
async function ownPendingCheckouts(
  admin: ReturnType<typeof createAdminClient>,
  userId: string,
  tierId: string,
): Promise<OwnPending[]> {
  const { data } = await admin
    .from("bookings")
    .select(
      "id, status, created_at, group_code, total_amount, deposit_amount, stripe_setup_intent_id, payments(id, status, scheduled_date, stripe_payment_intent_id)",
    )
    .eq("user_id", userId)
    .eq("tier_id", tierId)
    .eq("status", "pending")
    .order("created_at", { ascending: true })
    .order("id", { ascending: true })
    .limit(20);
  return data ?? [];
}

/** A booking's checkout rows: the payments with an intent and no scheduled date. */
function isCheckoutRow(p: OwnPending["payments"][number]): boolean {
  return p.scheduled_date === null && Boolean(p.stripe_payment_intent_id);
}

/** No code typed means "the group I already have"; a typed one must be that group. */
function sameGroup(existing: string | null, typed: string | null): boolean {
  if (!normalizeGroupCode(typed)) return true;
  return normalizeGroupCode(existing) === normalizeGroupCode(typed);
}

/**
 * The newest checkout intent on a pending booking, as far as it matters here:
 * open (can still take a card), moving (processing or succeeded: money is on
 * its way, settled on the spot if it has succeeded), or null for none usable.
 */
async function openCheckoutIntent(
  booking: OwnPending,
): Promise<{ status: "open"; intent: Stripe.PaymentIntent } | { status: "moving" } | null> {
  // A failed checkout row counts too: a declined card leaves the intent at
  // requires_payment_method, still able to take another card.
  const rows = booking.payments.filter(
    (p) => isCheckoutRow(p) && (p.status === "pending" || p.status === "requires_action" || p.status === "failed"),
  );
  for (const row of rows.reverse()) {
    try {
      const intent = await getStripe().paymentIntents.retrieve(row.stripe_payment_intent_id!);
      if (OPEN_INTENT_STATUSES.includes(intent.status)) return { status: "open", intent };
      if (intent.status === "succeeded" || intent.status === "processing") {
        if (intent.status === "succeeded") await syncPaymentFromStripe(intent);
        return { status: "moving" };
      }
    } catch {
      return { status: "moving" };
    }
  }
  return null;
}

/**
 * A pending booking's no-deposit card form (a SetupIntent, lib/deposit-waiver.ts),
 * as openCheckoutIntent reads a deposit's: "open" while it can still take a card,
 * "moving" once a card is saved (settled on the spot), null for none usable.
 */
async function openSetupIntent(booking: OwnPending): Promise<"open" | "moving" | null> {
  if (!booking.stripe_setup_intent_id) return null;
  try {
    const setup = await getStripe().setupIntents.retrieve(booking.stripe_setup_intent_id);
    if (OPEN_INTENT_STATUSES.includes(setup.status)) return "open";
    if (setup.status === "succeeded" || setup.status === "processing") {
      if (setup.status === "succeeded") await syncSetupIntentFromStripe(setup);
      return "moving";
    }
    return null;
  } catch {
    return "moving";
  }
}

/**
 * Another open early payment on this booking that was started before this one
 * (by Stripe's clock, ties broken by id so both sides agree), if there is one.
 * Returns its row id.
 */
async function earlierOpenBalancePayment(
  admin: ReturnType<typeof createAdminClient>,
  bookingId: string,
  mine: { rowId: string; intent: Stripe.PaymentIntent },
): Promise<string | null> {
  const { data: others } = await admin
    .from("payments")
    .select("id, stripe_payment_intent_id")
    .eq("booking_id", bookingId)
    .eq("status", "pending")
    .is("scheduled_date", null)
    .neq("id", mine.rowId)
    .not("stripe_payment_intent_id", "is", null);

  for (const other of others ?? []) {
    if (other.stripe_payment_intent_id === mine.intent.id) continue;
    try {
      const intent = await getStripe().paymentIntents.retrieve(other.stripe_payment_intent_id!);
      if (!OPEN_INTENT_STATUSES.includes(intent.status)) continue;
      const before =
        intent.created < mine.intent.created || (intent.created === mine.intent.created && intent.id < mine.intent.id);
      if (before) return other.id;
    } catch {
      continue;
    }
  }
  return null;
}

/**
 * The earliest pending booking by this traveler for this tier from the last
 * minute, if it is not this one. Ordered by created_at then id, so two twins
 * looking at the same moment agree on which is first. Any plan: one traveler
 * has one live checkout per package (see createBooking).
 */
async function earlierTwin(
  admin: ReturnType<typeof createAdminClient>,
  { userId, tierId, bookingId }: { userId: string; tierId: string; bookingId: string },
): Promise<string | null> {
  const { data: twins } = await admin
    .from("bookings")
    .select("id")
    .eq("user_id", userId)
    .eq("tier_id", tierId)
    .eq("status", "pending")
    .gte("created_at", new Date(Date.now() - TWIN_BOOKING_WINDOW_MS).toISOString())
    .order("created_at", { ascending: true })
    .order("id", { ascending: true })
    .limit(1);

  const first = twins?.[0]?.id;
  return first && first !== bookingId ? first : null;
}

/**
 * The twin that survives may not have written its payment row yet, and its
 * pay page has nothing to show until it has. Waits a few seconds for it.
 */
async function waitForCheckoutRow(admin: ReturnType<typeof createAdminClient>, bookingId: string): Promise<boolean> {
  for (let i = 0; i < 10; i++) {
    const { data } = await admin
      .from("payments")
      .select("id")
      .eq("booking_id", bookingId)
      .is("scheduled_date", null)
      .not("stripe_payment_intent_id", "is", null)
      .limit(1);
    if (data && data.length > 0) return true;
    await new Promise((resolve) => setTimeout(resolve, 400));
  }
  return false;
}

// Back to the bookings page with the reason on show, as a code the page turns
// into words (lib/flash.ts). A plain function, not a const arrow, so
// TypeScript knows the code after a call is unreachable.
function fail(code: AccountErrorCode): never {
  redirect(`/bookings?error=${code}`);
}

// Self-service cancellation only covers deposit_paid. An unpaid checkout is
// never shown to cancel (it is released on its own), and a
// paid_in_full booking needs human judgment (how much of the trip cost is
// recoverable this close to departure), not a button. Status-only: no
// Stripe refund is issued automatically. If a deposit was already charged,
// treat it as non-refundable unless a refund is handled manually — wire in
// stripe.refunds.create() here instead if that's not the intended policy.
export async function cancelBooking(formData: FormData) {
  const bookingId = String(formData.get("booking_id") ?? "");

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  // RLS ("Users can view own bookings") already scopes this to the
  // signed-in user's own rows.
  const { data: booking } = await supabase.from("bookings").select("id, status").eq("id", bookingId).single();

  // Only once the deposit is paid (owner, September 2026). An unpaid checkout
  // isn't shown in the account at all, and lib/stale-checkout.ts releases it
  // on its own, so there is nothing for the traveler to cancel before then.
  if (!booking || booking.status !== "deposit_paid") {
    fail("cannot_cancel");
  }

  const admin = createAdminClient();

  // Conditional on the status read above still holding. Between that read and
  // this write the deposit webhook can move the booking on, or the last
  // installment can make it paid_in_full, and a paid_in_full booking is not
  // one this button may cancel. No row back means it moved: same answer as if
  // it had been in that state to begin with.
  const { data: cancelled, error: bookingError } = await admin
    .from("bookings")
    .update({ status: "cancelled" })
    .eq("id", bookingId)
    .eq("status", "deposit_paid")
    .select("id");
  if (bookingError) {
    throw new Error(bookingError.message);
  }
  if (!cancelled || cancelled.length === 0) {
    fail("cannot_cancel");
  }

  // Stop the installment cron from charging a cancelled booking's
  // remaining scheduled payments. Runs after the status write above, which is
  // half of how a deposit webhook scheduling at this same moment is caught:
  // scheduleInstallments writes its rows and then reads the status, this
  // writes the status and then sweeps the rows, so whichever goes second sees
  // the other and the rows end up canceled either way.
  const { error: paymentsError } = await admin
    .from("payments")
    .update({ status: "canceled" })
    .eq("booking_id", bookingId)
    .eq("status", "scheduled");
  if (paymentsError) {
    throw new Error(paymentsError.message);
  }

  /*
   * Stop every card form still open on the booking as well: the deposit form
   * of a pending booking, an early payment the traveler started, a scheduled
   * payment waiting on their bank's check. Each is cancelled at Stripe so its
   * form stops taking money. Otherwise a form left open in another tab could
   * still be paid after the booking is gone, which leaves a person to sort
   * out the refund. One Stripe will not cancel is already moving money; its
   * row is left as it is for the webhook to settle, and lib/overpayment.ts
   * logs it for review.
   */
  const { data: open } = await admin
    .from("payments")
    .select("id, stripe_payment_intent_id")
    .eq("booking_id", bookingId)
    .or(POSSIBLY_OPEN_PAYMENT_FILTER)
    .not("stripe_payment_intent_id", "is", null);

  await Promise.all(
    (open ?? []).map(async (row) => {
      if (await cancelOpenIntent(row.stripe_payment_intent_id!)) {
        await admin
          .from("payments")
          .update({ status: "canceled" })
          .eq("id", row.id)
          .or(POSSIBLY_OPEN_PAYMENT_FILTER);
      } else {
        console.error(`cancelBooking: could not stop ${row.stripe_payment_intent_id} on cancelled booking ${bookingId}`);
      }
    }),
  );

  redirect("/bookings");
}
