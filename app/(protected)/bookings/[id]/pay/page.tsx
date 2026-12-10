import Image from "next/image";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { RoomPanel, ScheduleTable } from "@/components/ui";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { chooseAgainPath, isStalePending, recheckStaleCheckout, staleCheckoutCode } from "@/lib/stale-checkout";
import { getStripe } from "@/lib/stripe";
import { installmentSchedule, latePaymentNote } from "@/lib/installments";
import { paymentKindOf } from "@/lib/payments";
import { syncPaymentFromStripe, syncSetupIntentFromStripe } from "@/lib/stripe-sync";
import { bookingWaiverCode } from "@/lib/deposit-waiver";
import { formatAmount } from "@/lib/balance";
import { PAY_IN_FULL_DISCOUNT, klarnaPhrase } from "@/lib/deposit";
import { getRoomMedia } from "@/lib/room-media";
import { bookingCredit } from "@/lib/welcome-credit";
import { CONTACT } from "@/lib/site-content";
import { formatDay } from "@/app/(protected)/dates";
import { formatDateRange, formatPrice } from "@/lib/trips";
import { tierDisplayName } from "@/lib/tier-display";
import CheckoutForm from "@/components/CheckoutForm";
import ConfirmFreeBookingForm from "@/components/ConfirmFreeBookingForm";
import CheckoutSteps from "@/components/CheckoutSteps";
import { TravelInsuranceNote } from "@/components/TravelInsurance";
import { PENTHOUSE_DISCLAIMER } from "@/lib/penthouse";
import { SPRING_BREAK_TERMS } from "@/lib/spring-break-terms";
import { lineForDestination } from "@/lib/trip-lines";

/**
 * The trip terms the pay step's one box agrees to, for a trip whose waiver is not
 * the Assumption of Risk: spring break's (lib/spring-break-terms.ts). Undefined
 * keeps the Terms-and-waiver box Telluride has always had.
 */
function tripTermsFor(destination: string | null | undefined) {
  return lineForDestination(destination).assumptionOfRisk ? undefined : SPRING_BREAK_TERMS;
}

/**
 * Step 3 of checkout: the deposit, or the whole trip when the traveler chose
 * to pay in full.
 *
 * Two columns from lg up, the same shape as step 1: the card on the left, and
 * on the right the order it pays for, which answers the three questions a
 * traveler has with their wallet out: what am I buying, what comes off the
 * card right now, and what happens to the rest. On a phone the heading, then
 * the order, come before the card field in the DOM and on screen, so none of
 * that can be scrolled past on the way to paying.
 *
 * The one checkbox for the whole checkout is here, above the pay button:
 * agreement to the Terms and the Assumption of Risk, and authorization of the
 * charges (components/AuthorizeCharge.tsx). CheckoutForm records the agreement
 * before it confirms the card.
 */
export default async function PayPage(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: booking } = await supabase
    .from("bookings")
    .select(
      "id, trip_id, status, created_at, total_amount, deposit_amount, stripe_setup_intent_id, trips(name, destination, start_date, end_date), tiers(name, price, group_exclusive), payments(status, stripe_payment_intent_id, scheduled_date)"
    )
    .eq("id", params.id)
    .single();

  if (!booking) {
    notFound();
  }

  if (booking.status !== "pending") {
    redirect(`/bookings/${booking.id}/confirmation`);
  }

  // No card until someone is named on the booking (step 2, ../details). Before
  // anything is asked of Stripe, since the traveler is leaving this page.
  // Existence only; the admin client because the table is service-role only.
  const { data: identity } = await createAdminClient()
    .from("traveler_details")
    .select("submitted_at")
    .eq("booking_id", booking.id)
    .maybeSingle();
  if (!identity) {
    redirect(`/bookings/${booking.id}/details`);
  }

  // A booking its code pays for in full has no card form (createBooking), so
  // none of the Stripe reads below apply. The same stale-checkout release as
  // a paid one, then the terms and a button.
  if (Number(booking.total_amount) === 0) {
    if (isStalePending(booking)) {
      const stale = await recheckStaleCheckout(createAdminClient(), booking.id);
      if (!stale.ok) redirect(chooseAgainPath(stale.tripId, staleCheckoutCode(stale.reason)));
    }
    return <FreeBooking booking={booking} />;
  }

  /*
   * No deposit (NODEPOSIT, lib/deposit-waiver.ts): the card form is a
   * SetupIntent on the booking, which saves the card and takes nothing. Its
   * own reads, then the same page as a deposit, with $0 due today. A card
   * already saved, and the booking not told yet, is settled here and the
   * traveler moved on, as a deposit already paid is below.
   */
  const waived = Number(booking.deposit_amount) === 0 && Boolean(booking.stripe_setup_intent_id);
  let clientSecret: string;
  let payingInFull = false;
  if (waived) {
    const setup = await getStripe().setupIntents.retrieve(booking.stripe_setup_intent_id!);
    if (setup.status === "succeeded" || setup.status === "processing") {
      if (setup.status === "succeeded") await syncSetupIntentFromStripe(setup);
      redirect(`/bookings/${booking.id}/confirmation`);
    }
    // Cancelled: the checkout was let go (lib/stale-checkout.ts). Choose again.
    if (setup.status === "canceled") redirect(chooseAgainPath(booking.trip_id));
    clientSecret = setup.client_secret!;
  } else {
  // The checkout row: the one with no scheduled date. Read by shape rather
  // than position. A checkout whose plan was switched (createBooking carries
  // the booking on and replaces its card form) also has the old row, marked
  // canceled, and a declined card leaves its row failed, so the choice is made
  // deterministically: pending first, then requires_action, then failed, then
  // anything else, and within the best status the newest intent by Stripe's
  // clock (payments rows carry no timestamp of their own; ties by id).
  const checkoutRows = booking.payments.filter((p) => p.scheduled_date === null && p.stripe_payment_intent_id);
  if (checkoutRows.length === 0) {
    notFound();
  }
  const rank = (status: string) => {
    const i = ["pending", "requires_action", "failed"].indexOf(status);
    return i === -1 ? 3 : i;
  };
  const bestRank = Math.min(...checkoutRows.map((p) => rank(p.status)));
  const candidates = await Promise.all(
    checkoutRows
      .filter((p) => rank(p.status) === bestRank)
      .map((p) => getStripe().paymentIntents.retrieve(p.stripe_payment_intent_id!)),
  );
  const paymentIntent = candidates.reduce((newest, intent) =>
    intent.created > newest.created || (intent.created === newest.created && intent.id > newest.id) ? intent : newest,
  );

  // Already paid, and the booking just does not know it yet (a late webhook,
  // or a preview deployment that never gets one). Showing the card form again
  // would invite a second payment, so settle it here and move on.
  if (paymentIntent.status === "succeeded" || paymentIntent.status === "processing") {
    if (paymentIntent.status === "succeeded") await syncPaymentFromStripe(paymentIntent);
    redirect(`/bookings/${booking.id}/confirmation`);
  }

  // Which plan was picked at booking is read off the intent itself (set by
  // createBooking), not from anything the browser sends.
  payingInFull = paymentKindOf(paymentIntent) === "full";
  clientSecret = paymentIntent.client_secret!;
  }

  // A checkout opened more than 30 minutes ago no longer holds its bed. If
  // the package filled up, or another group took the penthouse, in that time,
  // the checkout is released here rather than offered a card form it could
  // overfill the tier with (lib/stale-checkout.ts). Otherwise it carries on.
  if (isStalePending(booking)) {
    const stale = await recheckStaleCheckout(createAdminClient(), booking.id);
    if (!stale.ok) redirect(chooseAgainPath(stale.tripId, staleCheckoutCode(stale.reason)));
  }

  const trip = booking.trips;
  const tierName = booking.tiers ? tierDisplayName(booking.tiers.name) : "Your package";
  const room = booking.tiers ? getRoomMedia(booking.tiers.name) : null;
  const photo = room?.photos[0] ?? null;
  const total = Number(booking.total_amount);
  const depositAmount = Number(booking.deposit_amount);
  const balance = Math.max(0, Math.round((total - depositAmount) * 100) / 100);

  // A payment in full has no schedule to preview; total_amount already has
  // the discount off.
  // The schedule the traveler is about to agree to. The rows do not exist yet:
  // scheduleInstallments writes them once the deposit clears, which is after
  // this page, from the same function, so the two agree. Display only; if they
  // ever drift, the booking follows lib/installments.ts.
  const schedule = payingInFull || !trip ? [] : installmentSchedule(trip.start_date, balance);
  const lateNote = payingInFull || !trip ? null : latePaymentNote(trip.start_date);
  const dueToday = payingInFull ? total : depositAmount;
  // The tier's list price, for showing the pay-in-full saving as a line. Only
  // when it is really the difference; the booking row is what is charged.
  const listPrice = booking.tiers ? Number(booking.tiers.price) : null;
  // A discount code on the booking (lib/discount-codes.ts), shown as its own
  // line. What it took off is on the redemption row, so it is always right.
  // The admin client because the table is service-role only; the booking was
  // read above through the traveler's own session, so it is theirs.
  const { data: redemption } = await createAdminClient()
    .from("discount_redemptions")
    .select("code, amount")
    .eq("booking_id", booking.id)
    // The discount only: an ambassador's $0 code beside it takes nothing off.
    .eq("kind", "discount")
    .maybeSingle();
  const codeOff = redemption ? Number(redemption.amount) : 0;
  // The new-account credit (lib/welcome-credit.ts), also already off the
  // total, and also shown as its own line.
  const creditOff = await bookingCredit(createAdminClient(), booking.id);
  // The no-deposit code, named in the order; it takes nothing off the price.
  const waiverCode = waived ? await bookingWaiverCode(createAdminClient(), booking.id) : null;
  // A tier repriced since booking would make the difference something else,
  // so it only shows when it is exactly what the discount can account for.
  const difference = listPrice !== null ? Math.round((listPrice - codeOff - creditOff - total) * 100) / 100 : 0;
  const saving = payingInFull && difference > 0 && difference <= PAY_IN_FULL_DISCOUNT ? difference : 0;
  // The breakdown from the list price shows only when it adds up exactly.
  const itemized =
    listPrice !== null &&
    (saving > 0 || codeOff > 0 || creditOff > 0) &&
    Math.round((listPrice - saving - codeOff - creditOff) * 100) === Math.round(total * 100);

  return (
    <main>
      <div className="shell max-w-[76rem] pb-20 pt-8 md:pb-28 md:pt-12">
        <CheckoutSteps current={3} />

        {/* Above both columns, so on a phone the page opens on what it is for,
            then the order, then the card. */}
        <header className="mt-8 border-b border-[--rule] pb-6 md:mt-10">
          <h1 id="payment-heading" className="t-heading text-[--text]">
            {payingInFull ? "Pay for your trip" : waived ? "Save your card" : "Pay your deposit"}
          </h1>
          <p className="mt-2 max-w-measure font-body text-body leading-[1.65] text-[--text-secondary]">
            {payingInFull ? (
              <>
                <span className="tabular-nums text-[--text]">{formatAmount(dueToday)}</span> today for the
                whole trip
                {PAY_IN_FULL_DISCOUNT > 0 && `, with ${formatPrice(PAY_IN_FULL_DISCOUNT)} off for paying it all now`}
                . Pay by card, or {klarnaPhrase(dueToday)}. We take nothing more after this, and
                don&rsquo;t keep the card. Your place is held for 30 minutes while you pay.
              </>
            ) : waived && schedule[0] ? (
              // No deposit: nothing today, and the card is for the balance.
              <>
                <span className="tabular-nums text-[--text]">{formatAmount(0)}</span> today.{" "}
                {waiverCode ? `${waiverCode} holds your spot with no deposit. ` : "Your spot is held with no deposit. "}
                <span className="text-[--text]">
                  The rest, <span className="tabular-nums">{formatAmount(schedule[0].amount)}</span>, comes off this
                  card on {formatDay(schedule[0].date)}
                  {schedule.length > 1 ? " and the dates below" : ""}.
                </span>{" "}
                {lateNote ? `${lateNote} ` : ""}Or pay it off with Klarna from your bookings page before then. Your
                place is held for 30 minutes while you finish.
              </>
            ) : lateNote && schedule[0] ? (
              // Booked after one of the trip's payment dates: that payment is
              // due the next day (installmentDates), which nobody expects from
              // "deposit", so it is said here in so many words, not only in
              // the schedule.
              <>
                <span className="tabular-nums text-[--text]">{formatAmount(dueToday)}</span> today holds your
                spot.{" "}
                <span className="text-[--text]">
                  {lateNote} That&rsquo;s <span className="tabular-nums">{formatAmount(schedule[0].amount)}</span>{" "}
                  on {formatDay(schedule[0].date)}, off this same card.
                </span>{" "}
                You can change the card by getting in touch. Your place is held for 30 minutes while you pay.
              </>
            ) : (
              <>
                <span className="tabular-nums text-[--text]">{formatAmount(dueToday)}</span> today holds your
                spot. The rest comes off this same card automatically
                {schedule.length > 1 && `, in ${schedule.length === 2 ? "two" : schedule.length} payments`}, or you
                can pay it off with Klarna from your bookings page. To change the card, get in touch. Your place
                is held for 30 minutes while you pay.
              </>
            )}
          </p>
        </header>

        <div className="mt-8 grid items-start gap-10 md:mt-10 lg:grid-cols-[minmax(0,1fr)_23rem] lg:gap-12 xl:gap-16">
          {/* -- the order ------------------------------------------------------ */}
          <aside
            aria-labelledby="order-heading"
            className="border border-[--rule] bg-[--surface-raised] lg:sticky lg:top-8 lg:order-2"
          >
            <h2 id="order-heading" className="sr-only">
              Your order
            </h2>

            <div className="flex gap-4 border-b border-[--rule] p-5 sm:p-6">
              {room && (
                <div className="w-28 shrink-0 sm:w-32">
                  {photo ? (
                    <div className="relative aspect-[3/2] overflow-hidden bg-[--surface-inset]">
                      <Image src={photo.src} alt={photo.alt} fill sizes="8rem" className="object-cover" />
                    </div>
                  ) : (
                    <RoomPanel room={room} size="thumb" />
                  )}
                </div>
              )}
              <div className="min-w-0">
                <p className="font-display text-display-s font-medium tracking-title text-[--text]">{tierName}</p>
                {room && (
                  <p className="mt-0.5 font-body text-body-s leading-[1.5] text-[--text-secondary]">{room.summary}</p>
                )}
              </div>
            </div>

            {trip && (
              <dl className="m-0 flex flex-col gap-2.5 border-b border-[--rule] p-5 font-body text-body-s sm:p-6">
                <Line label="Trip" value={trip.name} />
                <Line label="Dates" value={formatDateRange(trip.start_date, trip.end_date)} />
                <Line
                  label="Plan"
                  value={payingInFull ? "Paid in full" : waived ? "No deposit" : `${formatAmount(depositAmount)} deposit`}
                />
              </dl>
            )}

            <div className="p-5 sm:p-6">
              <dl className="m-0 flex flex-col gap-2.5 font-body text-body-s">
                {itemized && listPrice !== null ? (
                  <>
                    <Line label="Trip price" value={formatAmount(listPrice)} />
                    {redemption && codeOff > 0 && (
                      <Line label={`Code ${redemption.code}`} value={`−${formatAmount(codeOff)}`} />
                    )}
                    {creditOff > 0 && <Line label="Account credit" value={`−${formatAmount(creditOff)}`} />}
                    {saving > 0 && <Line label="Paying in full" value={`−${formatAmount(saving)}`} />}
                  </>
                ) : (
                  <Line label="Trip price" value={formatAmount(total)} />
                )}
                {waiverCode && <Line label={`Code ${waiverCode}`} value="No deposit" />}
                {!payingInFull && <Line label="Paid later" value={formatAmount(balance)} />}
                <div className="mt-2 flex items-baseline justify-between gap-4 border-t border-[--rule-strong] pt-4">
                  <dt className="font-body text-body font-medium text-[--text]">Due today</dt>
                  <dd className="m-0 font-display text-display-s font-medium tabular-nums tracking-title text-[--text]">
                    {formatAmount(dueToday)}
                  </dd>
                </div>
              </dl>

              {schedule.length > 0 && (
                <ScheduleTable
                  className="mt-7"
                  caption="Your payment schedule"
                  rows={[
                    {
                      key: "today",
                      date: "Today",
                      note: waived ? "No deposit" : "Deposit",
                      amount: formatAmount(depositAmount),
                      current: true,
                    },
                    ...schedule.map((row, i) => ({
                      key: `due-${i}`,
                      date: formatDay(row.date),
                      note: `${schedule.length === 1 ? "The rest" : `Payment ${i + 1} of ${schedule.length}`}${
                        row.late ? ", moved up" : ""
                      }`,
                      amount: formatAmount(row.amount),
                    })),
                  ]}
                  total={{ label: "Trip total", amount: formatAmount(total) }}
                />
              )}

              {/* The same disclosure the page has always carried, set as a
                  note in the order rather than a warning box: it is a term of
                  the purchase, not an alarm. */}
              <p className="mt-6 border-t border-[--rule] pt-5 font-body text-body-s leading-[1.65] text-[--text-secondary]">
                {/* Spring break gets Carter's own deposit sentence from its trip
                    terms (lib/spring-break-terms.ts) in place of "non-refundable";
                    until 10 December 2026 it gave the deposit back if the week was
                    not confirmed by December 1. The sliding scale is the Terms'
                    own, for both trips. */}
                {waived ? (
                  // No deposit, so nothing here is a deposit to keep or refund.
                  <>
                    <span className="font-medium text-[--text]">There&rsquo;s no deposit on this booking. </span>
                    Anything you pay is refunded on a sliding scale that closes 30 days before the trip. If an
                    installment is missed, your spot may be released.
                  </>
                ) : tripTermsFor(booking.trips?.destination) ? (
                  <>
                    <span className="font-medium text-[--text]">{SPRING_BREAK_TERMS.paragraphs[0]} </span>
                    Anything you pay above the deposit is refunded on a sliding scale that closes 30 days
                    before the trip.{payingInFull ? "" : " If an installment is missed, your spot may be released."}
                  </>
                ) : (
                  <span className="font-medium text-[--text]">The deposit is non-refundable. </span>
                )}
                {waived || tripTermsFor(booking.trips?.destination) ? null : payingInFull ? (
                  <>
                    Of this payment, <span className="tabular-nums">{formatAmount(depositAmount)}</span> is
                    the deposit, and once it clears that part is not refundable, whatever the reason for
                    canceling. The rest is refunded on a sliding scale that closes 30 days before the
                    trip.
                  </>
                ) : (
                  <>
                    Once this payment clears, the deposit is not refundable, whatever the reason for
                    canceling. Anything you pay above it is refunded on a sliding scale that closes 30
                    days before the trip. If an installment is missed, your spot may be released.
                  </>
                )}{" "}
                Read the{" "}
                <Link href="/terms#cancellation" target="_blank" rel="noreferrer" className={LINK}>
                  cancellation terms
                </Link>{" "}
                before you pay.
              </p>

              {/* Insurance, read next to the refund rule it answers, and set
                  as another note rather than a second thing to buy: the one
                  action on this page is the card. The link opens a new tab
                  (components/TravelInsurance.tsx) so a checkout in progress is
                  never navigated away from. */}
              <TravelInsuranceNote className="mt-5 border-t border-[--rule] pt-5" />
            </div>
          </aside>

          {/* -- the card ------------------------------------------------------- */}
          <section aria-label="Card details" className="min-w-0 lg:order-1">
            {/* The penthouse fill rule, read before the card is. Copy only;
                nothing about the charge changes (PENTHOUSE_DISCLAIMER). */}
            {booking.tiers?.group_exclusive && (
              <p className="mb-6 border-l-2 border-[--rule-strong] pl-4 font-body text-body-s leading-[1.6] text-[--text-secondary]">
                {PENTHOUSE_DISCLAIMER}
              </p>
            )}
            <CheckoutForm
              clientSecret={clientSecret}
              bookingId={booking.id}
              amountLabel={formatAmount(dueToday)}
              submitLabel={payingInFull ? `Pay ${formatAmount(dueToday)}` : waived ? "Save card, $0 today" : undefined}
              mode={waived ? "setup" : "payment"}
              acceptTerms
              tripTerms={tripTermsFor(booking.trips?.destination)}
              cardOnly={!payingInFull}
              scheduledCharges={schedule.map((row) => ({
                dateLabel: formatDay(row.date),
                amountLabel: formatAmount(row.amount),
              }))}
            />

            <div className="mt-10 flex flex-col gap-3 border-t border-[--rule] pt-6 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap gap-x-6">
                <Link
                  href={`/bookings/${booking.id}/details`}
                  className="inline-flex min-h-11 items-center font-body text-body-s text-[--text-secondary] underline underline-offset-4 hover:text-[--text]"
                >
                  Change your details
                </Link>
                <Link
                  href="/bookings"
                  className="inline-flex min-h-11 items-center font-body text-body-s text-[--text-secondary] underline underline-offset-4 hover:text-[--text]"
                >
                  Back to your bookings
                </Link>
              </div>
              <p className="font-body text-body-s text-[--text-secondary]">
                Questions?{" "}
                <a href={`mailto:${CONTACT.email}`} className={LINK}>
                  {CONTACT.email}
                </a>
              </p>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}

const LINK = "text-[--accent] underline underline-offset-2";

type FreeBookingRow = {
  id: string;
  total_amount: number;
  trips: { name: string; destination: string; start_date: string; end_date: string } | null;
  tiers: { name: string; price: number } | null;
};

/**
 * Step 3 for a booking its code pays for in full (ELLISCOMPUSC and the like,
 * lib/discount-codes.ts): the same two columns as a paid checkout, with the
 * order showing the code taking the whole price off, and in place of the card
 * the one box and a button (components/ConfirmFreeBookingForm). There is no
 * deposit, so none of the refund and insurance notes that hang off one.
 */
async function FreeBooking({ booking }: { booking: FreeBookingRow }) {
  const trip = booking.trips;
  const tierName = booking.tiers ? tierDisplayName(booking.tiers.name) : "Your package";
  const room = booking.tiers ? getRoomMedia(booking.tiers.name) : null;
  const photo = room?.photos[0] ?? null;
  // Admin client: the table is service-role only, and the booking was read
  // through the traveler's own session, so it is theirs.
  const { data: redemption } = await createAdminClient()
    .from("discount_redemptions")
    .select("code, amount")
    .eq("booking_id", booking.id)
    // The discount only: an ambassador's $0 code beside it takes nothing off.
    .eq("kind", "discount")
    .maybeSingle();

  return (
    <main>
      <div className="shell max-w-[76rem] pb-20 pt-8 md:pb-28 md:pt-12">
        <CheckoutSteps current={3} />

        <header className="mt-8 border-b border-[--rule] pb-6 md:mt-10">
          <h1 className="t-heading text-[--text]">Confirm your place</h1>
          <p className="mt-2 max-w-measure font-body text-body leading-[1.65] text-[--text-secondary]">
            {redemption ? (
              <>
                Your code <span className="text-[--text]">{redemption.code}</span> covers
              </>
            ) : (
              "Your code covers"
            )}{" "}
            the whole trip, deposit included. There&rsquo;s nothing to pay and no card to add. Your place is held for
            30 minutes while you confirm.
          </p>
        </header>

        <div className="mt-8 grid items-start gap-10 md:mt-10 lg:grid-cols-[minmax(0,1fr)_23rem] lg:gap-12 xl:gap-16">
          <aside
            aria-labelledby="order-heading"
            className="border border-[--rule] bg-[--surface-raised] lg:sticky lg:top-8 lg:order-2"
          >
            <h2 id="order-heading" className="sr-only">
              Your order
            </h2>

            <div className="flex gap-4 border-b border-[--rule] p-5 sm:p-6">
              {room && (
                <div className="w-28 shrink-0 sm:w-32">
                  {photo ? (
                    <div className="relative aspect-[3/2] overflow-hidden bg-[--surface-inset]">
                      <Image src={photo.src} alt={photo.alt} fill sizes="8rem" className="object-cover" />
                    </div>
                  ) : (
                    <RoomPanel room={room} size="thumb" />
                  )}
                </div>
              )}
              <div className="min-w-0">
                <p className="font-display text-display-s font-medium tracking-title text-[--text]">{tierName}</p>
                {room && (
                  <p className="mt-0.5 font-body text-body-s leading-[1.5] text-[--text-secondary]">{room.summary}</p>
                )}
              </div>
            </div>

            {trip && (
              <dl className="m-0 flex flex-col gap-2.5 border-b border-[--rule] p-5 font-body text-body-s sm:p-6">
                <Line label="Trip" value={trip.name} />
                <Line label="Dates" value={formatDateRange(trip.start_date, trip.end_date)} />
              </dl>
            )}

            <div className="p-5 sm:p-6">
              <dl className="m-0 flex flex-col gap-2.5 font-body text-body-s">
                {booking.tiers && <Line label="Trip price" value={formatAmount(Number(booking.tiers.price))} />}
                {/* Never a "−$0.00" line, as on the paid checkout above. */}
                {redemption && Number(redemption.amount) > 0 && (
                  <Line label={`Code ${redemption.code}`} value={`−${formatAmount(Number(redemption.amount))}`} />
                )}
                <div className="mt-2 flex items-baseline justify-between gap-4 border-t border-[--rule-strong] pt-4">
                  <dt className="font-body text-body font-medium text-[--text]">Due today</dt>
                  <dd className="m-0 font-display text-display-s font-medium tabular-nums tracking-title text-[--text]">
                    {formatAmount(Number(booking.total_amount))}
                  </dd>
                </div>
              </dl>
            </div>
          </aside>

          <section aria-label="Confirm" className="min-w-0 lg:order-1">
            <ConfirmFreeBookingForm bookingId={booking.id} tripTerms={tripTermsFor(booking.trips?.destination)} />

            <div className="mt-10 flex flex-col gap-3 border-t border-[--rule] pt-6 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap gap-x-6">
                <Link
                  href={`/bookings/${booking.id}/details`}
                  className="inline-flex min-h-11 items-center font-body text-body-s text-[--text-secondary] underline underline-offset-4 hover:text-[--text]"
                >
                  Change your details
                </Link>
                <Link
                  href="/bookings"
                  className="inline-flex min-h-11 items-center font-body text-body-s text-[--text-secondary] underline underline-offset-4 hover:text-[--text]"
                >
                  Back to your bookings
                </Link>
              </div>
              <p className="font-body text-body-s text-[--text-secondary]">
                Questions?{" "}
                <a href={`mailto:${CONTACT.email}`} className={LINK}>
                  {CONTACT.email}
                </a>
              </p>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="shrink-0 text-[--text-secondary]">{label}</dt>
      <dd className="m-0 min-w-0 text-right tabular-nums text-[--text]">{value}</dd>
    </div>
  );
}
