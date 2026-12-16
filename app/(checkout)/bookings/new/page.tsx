import Link from "next/link";
import { Alert, Button, cn } from "@/components/ui";
import CheckoutSteps from "@/components/CheckoutSteps";
import BookingForm, { type CheckoutTier } from "./BookingForm";
import JoinGroup, { type JoinGroupResult } from "./JoinGroup";
import PenthouseProgress from "@/components/PenthouseProgress";
import { PENTHOUSE_DISCLAIMER } from "@/lib/penthouse";
import {
  applyDiscount,
  computeDepositAmount,
  computePayInFullAmount,
  holdSpotLine,
  klarnaPhrase,
  noDepositLine,
  payInFullSaving,
} from "@/lib/deposit";
import { WAIVER_REFUSED, depositWaiverStatus, isDepositWaiverCode } from "@/lib/deposit-waiver";
import { discountCodeAmount, discountCodeIsForTrip, normalizeDiscountCode } from "@/lib/discount-codes";
import { lookupReferral, lookupReferralFor, referralCodeFromCookie, type Referral } from "@/lib/referral";
import { closeLabel, signupsClosed, SIGNUPS_CLOSED_LABEL } from "@/lib/signup-deadline";
import { lineById, lineForDestination } from "@/lib/trip-lines";
import { departuresByLine, departuresToOffer } from "@/lib/departure-picker";
import { offerCodeFromCookie } from "@/lib/code-offer-server";
import {
  WELCOME_CREDIT,
  creditOrCode,
  welcomeCreditFor,
  welcomeCreditOpen,
  type WelcomeCredit,
} from "@/lib/welcome-credit";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatAmount } from "@/lib/balance";
import { balanceDueDates, installmentSchedule, latePaymentNote, mustPayInFull } from "@/lib/installments";
import { formatDay } from "@/app/(protected)/dates";
import { countPenthouses, getRoomMedia, tierDisplayName, tierGrouping } from "@/lib/room-media";
import { CONTACT } from "@/lib/site-content";
import { SPRING_BREAK_TERMS } from "@/lib/spring-break-terms";
import { checkRateLimit } from "@/lib/rate-limit";
import { bookingsOpenForViewer } from "@/lib/early-access";
import { hasDeparted } from "@/lib/mountain-time";
import { checkoutErrorText } from "@/lib/flash";
import { clientIp } from "@/lib/client-ip";
import {
  availabilityLabel,
  checkGroupCode,
  formatDateRange,
  formatPrice,
  getPublishedTrip,
  getPublishedTrips,
  nightCount,
  tierAvailabilityLabel,
  type PublicTrip,
} from "@/lib/trips";

/*
 * Step 1 of checkout: choose the package, choose how to pay.
 *
 * The trip pages link here as /bookings/new?trip=<id>, and a package's Reserve
 * button adds &package=<tier name> so it arrives already selected. Both survive
 * the trip through /login (middleware keeps the query string on `next`). A page
 * that sells one line can say ?line=ski or ?line=spring-break instead of a trip,
 * and the dates are then that line's; ?trip= wins over it.
 *
 * Open to everyone, signed in or not (app/(checkout)/layout.tsx): the account
 * is made at the form's Continue button with an emailed code.
 *
 * With one trip (asked for, or the only one open) the page is the package
 * form. With several and none asked for, it first asks which dates, as a short
 * list of links, since the packages belong to a departure. Dates on more than
 * one line sit under their trip's name, because the weeks of two different trips
 * are not one list of dates (3 November 2026). A trip that was asked for and is
 * not open says so, then offers the rest of its line.
 */
export default async function NewBookingPage(props: {
  searchParams: Promise<{
    error?: string;
    trip?: string;
    /** ski or spring-break (lib/trip-lines.ts): which trip's dates, when no one trip is named. */
    line?: string;
    package?: string;
    group?: string;
    code?: string;
    /** The Referred by box, applied: a code, or "" when it was cleared. */
    referred?: string;
    /** A referral link that lands here directly (middleware.ts also keeps it in the cookie). */
    ref?: string;
    /** A no-deposit code the page applied (lib/deposit-waiver.ts), carried through reloads. */
    waiver?: string;
  }>;
}) {
  const searchParams = await props.searchParams;
  const wantedLine = lineById(searchParams.line);

  // Past the last close of every line nothing is booked (lib/signup-deadline.ts),
  // so there is nothing to choose. createBooking refuses too.
  if (signupsClosed()) {
    return (
      <main>
        <div className="shell max-w-[76rem] pb-20 pt-8 md:pb-28 md:pt-12">
          <SignupsClosed />
        </div>
      </main>
    );
  }

  // Who is looking, if anyone. Signed in with a confirmed email means the
  // form's Continue goes straight to createBooking; otherwise it asks for an
  // email and a code first. An unconfirmed session (none should exist while
  // Supabase's "Confirm email" is on) is treated as signed out, since the
  // code confirms the address and createBooking would refuse it anyway.
  const {
    data: { user },
  } = await (await createClient()).auth.getUser();
  const signedIn = Boolean(user?.email_confirmed_at) && !user?.is_anonymous;

  // The new-account credit (lib/welcome-credit.ts), for an account that still
  // has it: every figure below has it off, as createBooking will. Signed out,
  // the form says it comes off once the account is made at Continue instead.
  const credit = signedIn && user ? await welcomeCreditFor(createAdminClient(), user) : null;

  // ?code=, a giveaway discount code (lib/discount-codes.ts), from the link we
  // text a winner or from the Apply button beside the code box. Checked once,
  // here: a live code opens booking during the head start (a winner is as good
  // as invited, lib/early-access.ts) and the prices below already have it off.
  // createBooking checks again and claims it. Capped per IP like the group
  // check, so the page cannot be used to guess codes; over the cap, or unknown,
  // it simply shows as not working.
  //
  // Without one in the link, the $100 code this browser asked for on
  // /telluride (lib/code-offer-server.ts), so every Reserve on that page lands
  // here with it off, not only the button that carries it. A code in the link
  // wins, since it was typed or followed on purpose, and so does an empty one
  // (?code=), which is the code box emptied to take a code off. A cookie code
  // that no longer works is simply left off, with no "didn't work" line:
  // nobody typed it here. It is not counted against the per-IP cap below,
  // which is for codes worth guessing (lib/code-offer-server.ts says why).
  //
  // An ambassador's $0 code in the discount box is not a discount: it moves
  // to Referred by (below), as createBooking moves it, and the discount box
  // comes up empty. The playbook told friends to use the discount box.
  //
  // A no-deposit code in ?code= (the Travel Tuesday email's link,
  // lib/deposit-waiver.ts) is neither: it is read below as the waiver.
  const typedCode = normalizeDiscountCode(searchParams.code);
  const typedCodeIsWaiver = typedCode ? await isDepositWaiverCode(createAdminClient(), typedCode) : false;
  const movedReferral = typedCode && !typedCodeIsWaiver ? await lookupReferral(createAdminClient(), typedCode) : null;
  const linkCode = movedReferral || typedCodeIsWaiver ? null : typedCode;
  const cookieCode = searchParams.code === undefined ? await offerCodeFromCookie() : null;
  const discountCode = linkCode ?? cookieCode;
  const codeChecked =
    discountCode !== null &&
    Boolean(cookieCode || (await checkRateLimit(`discount-check:${await clientIp()}`, 30, 60 * 60)));

  // Not on sale yet: nothing to choose, so no packages and no trip lookups.
  // createBooking refuses too, and sends anyone who posts anyway back here.
  // The list is the exception during its head start, and so is anyone holding
  // a live discount code (lib/early-access.ts), which is only looked up then.
  if (!(await bookingsOpenForViewer(codeChecked ? discountCode : null, user?.id))) {
    return (
      <main>
        <div className="shell max-w-[76rem] pb-20 pt-8 md:pb-28 md:pt-12">
          <OpensSoon badLink={searchParams.error === "early_access"} tripHref={wantedLine?.path ?? "/telluride"} />
        </div>
      </main>
    );
  }

  const requestedId = searchParams.trip;
  // A departure past its own booking close (December from 15 November) is
  // not offered: a link straight to it says so and lists what is still open.
  const requestedRaw = requestedId ? await getPublishedTrip(requestedId) : null;
  const requestClosedOn = requestedRaw?.bookingClosed ? closeLabel(requestedRaw.startDate) : null;
  const requested = requestClosedOn ? null : requestedRaw;
  // A week closed under someone keeps them on that trip: its other week, not
  // the other trip. checkoutError (createBooking) sends everyone back with
  // ?trip=, so that one parameter is what carries the line through a failure.
  const { trips, lineMissed } = requested
    ? { trips: [requested] as PublicTrip[], lineMissed: null }
    : departuresToOffer((await getPublishedTrips()).filter((t) => !t.bookingClosed), {
        line: wantedLine ?? (requestedRaw ? lineForDestination(requestedRaw.destination) : null),
        requestedPackage: searchParams.package,
      });
  const requestMissed = Boolean(requestedId) && requested === null && !requestClosedOn;
  const trip = trips.length === 1 ? trips[0] : null;
  const lineGroups = departuresByLine(trips);
  const severalLines = lineGroups.length > 1;

  // Spring break takes a discount only from a code made for its weeks, one
  // whose trip_ids lists this week (ATO, Carter, 9 December 2026; CHPTR, 16
  // December). Everything else is as it has been since 10 November ("make sure
  // it's just a tracking thing on spring break"): an ambassador's code there,
  // whatever it takes off on Telluride, is only the credit (lookupReferralFor),
  // and a code with no trip_ids takes nothing off. createBooking decides it the
  // same way. Telluride's codes are untouched.
  const springBreak = (trip ? lineForDestination(trip.destination) : wantedLine)?.id === "spring-break";

  // What the code takes off each package of this trip, since a code can be for
  // one package only, or take a share of the price (lib/discount-codes.ts).
  // Checked for signed-out visitors too, now that they can see prices here.
  // The user id matters for someone with an abandoned checkout of their own
  // (see discount_code_uses), and for a code they may use only once.
  let discount: Discount | null = null;
  if (
    trip &&
    discountCode &&
    codeChecked &&
    (!springBreak || (await discountCodeIsForTrip(createAdminClient(), discountCode, trip.id)))
  ) {
    const admin = createAdminClient();
    const amounts: Record<string, number> = {};
    await Promise.all(
      trip.tiers.map(async (tier) => {
        const amount = await discountCodeAmount(admin, discountCode, user?.id, tier.id);
        if (amount !== null) amounts[tier.id] = amount;
      }),
    );
    if (Object.keys(amounts).length > 0) discount = { code: discountCode, amounts };
  }

  /*
   * Referred by (lib/referral.ts): the ambassador this booking will be
   * credited to. In order, whichever is there first:
   *
   *   - a code applied in the box itself (?referred=);
   *   - an ambassador's code moved over from the discount box, which also
   *     beats a box emptied earlier;
   *   - nothing, when the box was emptied on purpose (?referred= empty);
   *   - a referral link, landing here (?ref=) or remembered (the cookie
   *     middleware.ts set from any page's ?ref=, for 30 days).
   *
   * Only a typed code that does not match says so; a stale cookie or link is
   * simply left out. Each lookup only ever answers for an ambassador's code,
   * so the box cannot be used to test discount codes, and is not counted
   * against the per-IP cap above.
   */
  const admin = createAdminClient();

  /*
   * The no-deposit code (lib/deposit-waiver.ts): from ?waiver= once applied,
   * else from the email's ?code=, else typed under Ambassador code, which
   * spring break shows in place of a discount box. Moved out of that box, as
   * an ambassador's code is moved out of the discount box. Checked against
   * this trip, so on Telluride it is refused with a line saying why, and the
   * $100 deposit stands. createBooking checks it again and claims it.
   */
  const referredRaw = normalizeDiscountCode(searchParams.referred);
  const referredIsWaiver = referredRaw ? await isDepositWaiverCode(admin, referredRaw) : false;
  const waiverCandidate =
    normalizeDiscountCode(searchParams.waiver) ??
    (typedCodeIsWaiver ? typedCode : null) ??
    (referredIsWaiver ? referredRaw : null);
  let waiver: { code: string } | null = null;
  let waiverRefused: string | null = null;
  if (trip && waiverCandidate) {
    const status = await depositWaiverStatus(admin, waiverCandidate, trip.id, user?.id);
    if (status === "ok") waiver = { code: waiverCandidate };
    else if (status) waiverRefused = WAIVER_REFUSED[status];
  }
  // The box as if the waiver had never been typed in it.
  const referredParam = referredIsWaiver ? undefined : searchParams.referred;

  let referral: ReferralBox | null = null;
  let referralRejected: string | null = null;
  const typedReferral = referredIsWaiver ? null : referredRaw;
  // On spring break a money-off ambassador code in ?code= moves over as well,
  // since there it is only the credit; elsewhere only a $0 one does (above).
  const moved = springBreak && linkCode ? await lookupReferralFor(admin, linkCode, true) : movedReferral;
  // A ?code= that comes off nothing says so in the discount box, unless it is
  // an ambassador's code that went over to the ambassador box instead.
  const discountRejected = Boolean(linkCode) && discount === null && !(springBreak && moved);
  if (typedReferral) {
    const found = await lookupReferralFor(admin, typedReferral, springBreak);
    if (found) referral = { code: found.code, name: found.name, from: "typed" };
    else referralRejected = typedReferral;
  } else if (moved) {
    referral = { code: moved.code, name: moved.name, from: "moved" };
  } else if (referredParam === undefined) {
    const fromLink =
      (await lookupReferralFor(admin, searchParams.ref, springBreak)) ??
      (await lookupReferralFor(admin, await referralCodeFromCookie(), springBreak));
    if (fromLink) referral = { code: fromLink.code, name: fromLink.name, from: "link" };
  }

  // ?group=CODE, from a friend's invite link or the JoinGroup form. Checked on
  // the server against the penthouse claims; the page only ever learns which
  // tiers this code opens, never whose code holds the others.
  const hasPenthouse = trip?.tiers.some((t) => t.groupExclusive) ?? false;
  //
  // Each check answers "is this a real code on these dates", so it is capped
  // per IP like /api/penthouse-progress: plenty for a group typing a code
  // wrong a few times, useless for walking the code space. Over the cap the
  // code is simply not checked.
  const groupAllowed =
    Boolean(trip && searchParams.group) && (await checkRateLimit(`group-check:${await clientIp()}`, 60, 60 * 60));
  const group = trip && searchParams.group && groupAllowed ? await checkGroupCode(trip, searchParams.group) : null;
  const joinResult: JoinGroupResult = !group?.code
    ? { state: "none" }
    : group.unlocks.length > 0
      ? { state: "unlocked", tierNames: trip!.tiers.filter((t) => group.unlocks.includes(t.id)).map((t) => tierDisplayName(t.name)) }
      : group.knownOnTrip
        ? { state: "not-penthouse" }
        : { state: "unknown" };

  // ?error= is a code (lib/flash.ts), never text to show as it stands. A
  // penthouse held by another group is named from the package in the link,
  // looked up on the trip, not taken from the query string.
  const wantedPackage = searchParams.package?.trim().toLowerCase();
  const namedTier = trip?.tiers.find((t) => t.id === wantedPackage || t.name.trim().toLowerCase() === wantedPackage);
  const errorText = checkoutErrorText(searchParams.error, namedTier?.name);

  // Said once: a closed week already says what is below it.
  const lineClosedOut = !requestMissed && !requestClosedOn ? lineMissed : null;

  const alerts = (errorText || requestMissed || requestClosedOn || lineClosedOut) && (
    <div className="mt-8 flex flex-col gap-4">
      {errorText && (
        <Alert tone="warning" title="That did not go through">
          {errorText}
        </Alert>
      )}
      {requestMissed && (
        <Alert tone="info" title="That trip is closed">
          The departure you followed is no longer taking bookings. Everything still open is below.
        </Alert>
      )}
      {requestClosedOn && (
        <Alert tone="info" title="That week has closed">
          Booking for that week closed on {requestClosedOn}. Everything still open is below.
        </Alert>
      )}
      {lineClosedOut && (
        <Alert tone="info" title={`${lineClosedOut.place} isn\u2019t taking bookings`}>
          Nothing on that trip is open right now. Everything still open is below.
        </Alert>
      )}
    </div>
  );

  return (
    <main>
      <div className="shell max-w-[76rem] pb-20 pt-8 md:pb-28 md:pt-12">
        <CheckoutSteps current={1} />

        {trips.length === 0 ? (
          <>
            {alerts}
            <NothingOpen />
          </>
        ) : trip ? (
          <>
            <TripHeader trip={trip} showAll={Boolean(requested) || trips.length > 1} />
            {alerts}
            {/* Joining friends with their code: their penthouse's progress, shown
                only because the code matched (checkGroupCode, server-side). */}
            {group?.code &&
              trip.tiers
                .filter((t) => group.progress[t.id])
                .map((t) => (
                  <PenthouseProgress
                    key={t.id}
                    className="mt-8"
                    initial={group.progress[t.id]}
                    renderedAt={new Date().toISOString()}
                    tierId={t.id}
                    groupCode={group.code!}
                    joining={tierDisplayName(t.name)}
                  />
                ))}
            <div className="mt-10 md:mt-12">
              <Packages
                trip={trip}
                requestedPackage={searchParams.package}
                unlocked={group?.unlocks ?? []}
                groupCode={group?.knownOnTrip ? (group.code ?? undefined) : undefined}
                discount={discount}
                rejectedCode={discountRejected ? discountCode : null}
                referral={referral}
                rejectedReferral={referralRejected}
                referralCleared={referredParam === "" && !referral}
                signedIn={signedIn}
                credit={credit}
                waiver={waiver}
                waiverRefused={waiverRefused}
              />
            </div>
            {hasPenthouse && (
              <JoinGroup
                tripId={trip.id}
                requestedPackage={searchParams.package}
                discountCode={discount?.code}
                code={group?.code ?? undefined}
                result={joinResult}
              />
            )}
          </>
        ) : (
          <>
            <header className="mt-8 border-b border-[--rule] pb-6 md:mt-10">
              <h1 className="t-heading text-[--text]">{severalLines ? "Choose your trip" : "Choose your dates"}</h1>
              <p className="mt-2 font-body text-body text-[--text-secondary]">
                {severalLines
                  ? "Pick the trip and the week, then the package."
                  : "Every departure is the same trip. Pick the week, then the package."}
              </p>
            </header>
            {alerts}
            {/* One step, still: the same links, with the trip's name over each
                set when there is more than one trip to tell apart. */}
            {lineGroups.map(({ line, trips: onLine }) => (
              <div key={line.id} className={severalLines ? "mt-10" : undefined}>
                {severalLines && (
                  <div>
                    <p className="t-micro text-[--text-secondary]">{line.name}</p>
                    <h2 className="t-subheading mt-2 text-[--text]">{line.place}</h2>
                    <p className="mt-2 font-body text-body-s leading-[1.6] text-[--text-secondary]">{line.pickerNote}</p>
                  </div>
                )}
                <Departures
                  trips={onLine}
                  requestedPackage={searchParams.package}
                  group={searchParams.group}
                  code={normalizeDiscountCode(searchParams.code) ?? undefined}
                  referred={referral?.from === "typed" ? referral.code : undefined}
                  waiver={waiverCandidate !== typedCode ? (waiverCandidate ?? undefined) : undefined}
                />
              </div>
            ))}
          </>
        )}
      </div>
    </main>
  );
}

/* -- the trip, compactly ---------------------------------------------------- */

function TripHeader({ trip, showAll }: { trip: PublicTrip; showAll: boolean }) {
  const nights = nightCount(trip.startDate, trip.endDate);
  const line = lineForDestination(trip.destination);
  return (
    <header className="mt-8 flex flex-col gap-3 border-b border-[--rule] pb-6 sm:flex-row sm:items-end sm:justify-between md:mt-10">
      <div className="min-w-0">
        <h1 className="t-heading text-[--text]">{trip.name}</h1>
        <p className="mt-2 font-body text-body text-[--text-secondary]">
          <span className="text-[--text]">{formatDateRange(trip.startDate, trip.endDate)}</span>
          {", "}
          {nights} {nights === 1 ? "night" : "nights"}
          {", "}
          {trip.destination}
        </p>
      </div>
      {showAll && (
        // This trip's other dates. Plain /bookings/new is every trip.
        <Link
          href={`/bookings/new?line=${line.id}`}
          className="inline-flex min-h-11 shrink-0 items-center font-body text-body-s text-[--accent] underline underline-offset-4"
        >
          Change dates
        </Link>
      )}
    </header>
  );
}

/* -- the packages ------------------------------------------------------------ */

/** A discount code that checked out, and what it takes off each package it works on, by tier id. */
type Discount = { code: string; amounts: Record<string, number> };

/**
 * The Referred by box: the ambassador, and how the code got there. "moved"
 * is one typed into the discount box; "link" came from a ?ref= link.
 */
type ReferralBox = Referral & { from: "typed" | "moved" | "link" };

function Packages({
  trip,
  requestedPackage,
  unlocked,
  groupCode,
  discount,
  rejectedCode,
  referral,
  rejectedReferral,
  referralCleared,
  signedIn,
  credit,
  waiver,
  waiverRefused,
}: {
  trip: PublicTrip;
  requestedPackage?: string;
  /** Claimed penthouses the ?group= code opens (checked server-side). */
  unlocked: string[];
  /** A code known on this trip, to prefill the order's group code field. */
  groupCode?: string;
  /** A ?code= that checked out: every figure below has it off. */
  discount: Discount | null;
  /** A ?code= that did not, to show in the box with a line saying so. */
  rejectedCode: string | null;
  /** The ambassador this booking will be credited to, and how the box got it. */
  referral: ReferralBox | null;
  /** A code typed into Referred by that is not an ambassador's. */
  rejectedReferral: string | null;
  /** Referred by was emptied on purpose, so a link's code stays out. */
  referralCleared: boolean;
  signedIn: boolean;
  /** The account's new-account credit, if it still has it. */
  credit: WelcomeCredit | null;
  /** A no-deposit code that checked out for this trip (lib/deposit-waiver.ts). */
  waiver: { code: string } | null;
  /** Why a no-deposit code in the link or a box did not, said beside the order. */
  waiverRefused: string | null;
}) {
  // The credit and a code do not combine: the bigger one comes off, the code
  // on a tie (creditOrCode, as createBooking decides it). Only that one is in
  // the figures below; the other is named in the order panel as set aside.
  // Decided per package for the figures, since a code can be worth a
  // different amount on each, or nothing. The set-aside note is one line for
  // the page, decided on the code's best package; for a code worth the same
  // everywhere, which every code but a one-package one is, that is the same.
  const bestCode = discount ? Math.max(...Object.values(discount.amounts)) : 0;
  const applied = creditOrCode(bestCode, credit?.amount ?? 0);
  // A code worth nothing on every package: an ambassador's $0 code, made only
  // to record who sent the booking, or one whose discount has ended
  // (discount_ends_at). Either way it still goes on the booking, which is what
  // credits the ambassador (lib/discount-codes.ts). So it shows as applied,
  // with no line taking $0 off, and is never the one set aside for the credit.
  const attributionOnly = discount !== null && bestCode === 0;
  const tiers: CheckoutTier[] = trip.tiers.map((tier) => {
    // A penthouse another group holds is taken, unless the code in the link is
    // that group's. Then it is theirs to join, capacity permitting.
    const taken = tier.claimed && !unlocked.includes(tier.id);
    const soldOut = taken || (tier.spotsLeft !== null && tier.spotsLeft <= 0);
    const room = getRoomMedia(tier.name);
    const here = creditOrCode(discount?.amounts[tier.id] ?? 0, credit?.amount ?? 0);
    const off = here.code + here.credit;
    // The code and the credit come off after the pay-in-full saving, as in
    // createBooking, so these are exactly the figures the card will be charged.
    const price = applyDiscount(tier.price, off);
    const full = applyDiscount(computePayInFullAmount(tier.price), off);
    // No deposit with a waiver, as createBooking prices it: $0 down and the
    // whole price as the balance. Not on a package a code makes free.
    const deposit = waiver && price > 0 ? 0 : computeDepositAmount(price);
    const saving = payInFullSaving(tier.price);
    // The same split and dates scheduleInstallments will write once the
    // deposit clears, so the form names the payments the card will see.
    const schedule = installmentSchedule(trip.startDate, Math.round((price - deposit) * 100) / 100);
    return {
      id: tier.id,
      name: tier.name,
      soldOut,
      taken,
      terms: tier.groupExclusive ? PENTHOUSE_DISCLAIMER : null,
      availability: soldOut ? null : tierAvailabilityLabel(tier.spotsLeft),
      summary: room?.summary ?? tier.description,
      inclusions: tier.inclusions,
      room,
      ...tierGrouping(tier.name, countPenthouses(trip.tiers)),
      // Exact to the cent: formatPrice rounds to the dollar, and these are
      // the figures that come off the card.
      priceLabel: formatAmount(tier.price),
      depositLabel: formatAmount(deposit),
      fullLabel: formatAmount(full),
      balanceLabel: formatAmount(Math.round((price - deposit) * 100) / 100),
      scheduleLabel: schedule.map((row) => `${formatAmount(row.amount)} on ${formatDay(row.date)}`).join(" and "),
      // Nothing to split when a code leaves no more than the deposit, and
      // createBooking takes that checkout as a payment in full. Nor once the
      // departure is paid in full at booking (mustPayInFull: January from 4
      // December 2026), where "$100 holds your spot" would contradict the one
      // plan on offer; fullOnlyNote says how it is paid instead.
      holdLine:
        schedule.length === 0 || mustPayInFull(trip.startDate)
          ? null
          : waiver && deposit === 0
            ? noDepositLine(waiver.code, schedule.length, full)
            : holdSpotLine(schedule.length, full),
      klarnaLabel: klarnaPhrase(full),
      // One balance payment (December, on the signup deadline): Klarna gets
      // its own line under the deposit, since a single larger charge is the
      // one a traveler most wants to spread out.
      balanceKlarnaNote:
        schedule.length === 1
          ? `Or ${klarnaPhrase(Math.round((price - deposit) * 100) / 100)} from your bookings page any time before then.`
          : null,
      savingLabel: saving > 0 ? formatAmount(saving) : null,
      codeLabel: here.code > 0 ? formatAmount(here.code) : null,
      // Nothing to pay on either plan: createBooking makes no card form.
      free: here.code > 0 && price === 0,
    };
  });

  // A departure that is closed as a whole (it leaves today or has left, or
  // every place is gone) offers nothing, whatever a single tier's count says.
  // createBooking refuses a departed trip as well.
  const departed = hasDeparted(trip.startDate);
  const open = departed || trip.status === "soldOut" ? [] : tiers.filter((t) => !t.soldOut);
  if (open.length === 0) {
    return (
      <div className="flex flex-col items-start gap-5 border border-[--rule] bg-[--surface-raised] p-6 md:p-10">
        <h2 className="t-subheading text-[--text]">
          {departed ? "These dates are no longer taking bookings" : "Every package on these dates is taken"}
        </h2>
        <p className="max-w-measure font-body text-body leading-[1.7] text-[--text-secondary]">
          Another departure may still have room.
        </p>
        <Button href="/bookings/new" variant="secondary" size="md">
          See every open trip
        </Button>
      </div>
    );
  }

  // The package named in the link (by name from the trip pages, by id from a
  // penthouse invite), if it is open; then a penthouse the group code opened;
  // otherwise the first open one.
  const wanted = requestedPackage?.trim().toLowerCase();
  const initial =
    open.find((t) => wanted && (t.name.trim().toLowerCase() === wanted || t.id === wanted)) ??
    open.find((t) => unlocked.includes(t.id)) ??
    open[0];

  return (
    <BookingForm
      tripId={trip.id}
      tiers={tiers}
      initialTierId={initial.id}
      lateNote={latePaymentNote(trip.startDate)}
      contactEmail={CONTACT.email}
      packagesNote={lineForDestination(trip.destination).packagesNote}
      // Spring break says its deposit rule in Carter's own words, which link to
      // its trip terms, in place of "Deposits are non-refundable."
      // (lib/spring-break-terms.ts). Until 10 December 2026 they also gave the
      // deposit back if the week was not confirmed by December 1.
      depositTerm={lineForDestination(trip.destination).assumptionOfRisk ? null : SPRING_BREAK_TERMS.paragraphs[0]}
      // Spring break's code boxes sit open, under their own labels (BookingForm).
      // Its discount box takes only codes made for its weeks, such as ATO.
      codesOpen={lineForDestination(trip.destination).id === "spring-break"}
      initialGroupCode={groupCode}
      discount={discount && (applied.code > 0 || attributionOnly) ? { code: discount.code, attributionOnly } : null}
      rejectedCode={rejectedCode}
      referral={referral}
      rejectedReferral={rejectedReferral}
      referralCleared={referralCleared}
      // From PAY_IN_FULL_FROM_BY_START (December from 11 November) there is
      // no deposit to offer: the balance date is days away.
      fullOnlyNote={
        mustPayInFull(trip.startDate)
          ? `The rest of this trip is due ${formatDay(balanceDueDates(trip.startDate)[0])}, so it's paid in full when you book.`
          : null
      }
      signedIn={signedIn}
      waiver={waiver}
      waiverRefused={waiverRefused}
      credit={credit && applied.credit > 0 ? { label: formatAmount(credit.amount), expiresAt: credit.expiresAt } : null}
      setAside={
        discount && !attributionOnly && applied.code === 0
          ? { kind: "code", code: discount.code }
          : credit && applied.credit === 0
            ? { kind: "credit", label: formatAmount(credit.amount) }
            : null
      }
      // Signed out, a new account would get the credit at Continue, unless a
      // code already takes off as much or more; then the note would promise
      // money that never comes off. Nor once new accounts no longer get it
      // (WELCOME_CREDIT_ENDS).
      creditOffer={
        signedIn || !welcomeCreditOpen() || bestCode >= WELCOME_CREDIT
          ? null
          : formatAmount(WELCOME_CREDIT)
      }
    />
  );
}

/* -- several departures ------------------------------------------------------- */

function Departures({
  trips,
  requestedPackage,
  group,
  code,
  referred,
  waiver,
}: {
  trips: PublicTrip[];
  requestedPackage?: string;
  group?: string;
  /** A ?code= from a winner's link, carried on so choosing the dates keeps it. */
  code?: string;
  /** A Referred by code typed before the dates were chosen. A link's is in the cookie. */
  referred?: string;
  /** A no-deposit code not already carried as ?code=. */
  waiver?: string;
}) {
  const packageParam =
    (requestedPackage ? `&package=${encodeURIComponent(requestedPackage)}` : "") +
    (group ? `&group=${encodeURIComponent(group)}` : "") +
    (code ? `&code=${encodeURIComponent(code)}` : "") +
    (referred ? `&referred=${encodeURIComponent(referred)}` : "") +
    (waiver ? `&waiver=${encodeURIComponent(waiver)}` : "");
  return (
    <ul className="m-0 mt-8 flex list-none flex-col gap-3 p-0">
      {trips.map((trip) => {
        const soldOut = trip.status === "soldOut";
        const nights = nightCount(trip.startDate, trip.endDate);
        const body = (
          <>
            <span className="flex min-w-0 flex-col gap-1">
              <span className="font-display text-display-s font-medium tracking-title text-[--text]">
                {formatDateRange(trip.startDate, trip.endDate)}
              </span>
              <span className="font-body text-body-s text-[--text-secondary]">
                {trip.name}, {nights} {nights === 1 ? "night" : "nights"}, {trip.destination}
              </span>
            </span>
            <span className="flex shrink-0 flex-col items-start gap-1 sm:items-end">
              <span className="font-body text-body tabular-nums text-[--text]">
                From {formatPrice(trip.priceFrom)}
              </span>
              <span className={cn("t-micro", trip.status === "few" ? "text-[--flag-ink]" : "text-[--text-secondary]")}>
                {availabilityLabel(trip.status)}
              </span>
            </span>
          </>
        );
        const box =
          "flex flex-col gap-4 border border-[--rule] bg-[--surface-raised] p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6";
        return (
          <li key={trip.id}>
            {soldOut ? (
              <div className={cn(box, "opacity-60")} aria-disabled="true">
                {body}
              </div>
            ) : (
              <Link
                href={`/bookings/new?trip=${trip.id}${packageParam}`}
                className={cn(
                  box,
                  "no-underline transition-colors duration-fast hover:border-[--accent-solid]",
                )}
              >
                {body}
              </Link>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function NothingOpen() {
  return (
    <div className="mt-10 flex flex-col items-start gap-6 border border-[--rule] bg-[--surface-raised] px-6 py-14 md:px-10 md:py-16">
      <h1 className="t-heading max-w-[22ch] text-[--text]">No departures are taking bookings right now</h1>
      <p className="max-w-measure font-body text-body leading-[1.7] text-[--text-secondary]">
        Trips go up a few at a time. Tell us where your chapter wants to go and you hear about the
        next one first.
      </p>
      <Button href="/contact" variant="primary" size="md">
        Get in touch
      </Button>
    </div>
  );
}

/**
 * Past the last close of every line (lib/signup-deadline.ts, signupsClosed):
 * said plainly, with the waitlist for the next trip. It used to name Telluride,
 * when Telluride was all there was.
 */
function SignupsClosed() {
  return (
    <div className="mt-10 flex flex-col items-start gap-6 bg-[--surface-raised] px-6 py-14 md:px-10 md:py-16">
      <h1 className="t-heading max-w-[22ch] text-[--text]">Signups are closed</h1>
      <p className="max-w-measure font-body text-body leading-[1.7] text-[--text-secondary]">
        Signups closed on {SIGNUPS_CLOSED_LABEL}. Join the waitlist to hear about the next trip first.
      </p>
      <div className="flex flex-wrap gap-3">
        <Button href="/waitlist" variant="primary" size="md">
          Join the waitlist
        </Button>
        <Button href="/bookings" variant="secondary" size="md">
          Your bookings
        </Button>
      </div>
    </div>
  );
}

/** Before bookings open: where to look meanwhile, instead of packages nobody can buy. */
/**
 * Before launch. `badLink` is an early-access link that did not check out
 * (mistyped, or its owner unsubscribed), said plainly so nobody thinks the
 * site is broken.
 */
function OpensSoon({ badLink = false, tripHref }: { badLink?: boolean; tripHref: string }) {
  return (
    <div className="mt-10 flex flex-col items-start gap-6 border border-[--rule] bg-[--surface-raised] px-6 py-14 md:px-10 md:py-16">
      {badLink && (
        <p className="max-w-measure font-body text-body leading-[1.7] text-[--text]">
          That early-access link didn&rsquo;t open booking. Use the button in your
          email, or write to bookings@outrider.travel and we&rsquo;ll send it again.
        </p>
      )}
      <h1 className="t-heading max-w-[22ch] text-[--text]">Booking opens soon</h1>
      <p className="max-w-measure font-body text-body leading-[1.7] text-[--text-secondary]">
        The dates, the packages and the pricing are final, and we&rsquo;ll be taking spots shortly. Join the
        list to hear the moment it opens.
      </p>
      <div className="flex flex-wrap gap-3">
        <Button href={tripHref} variant="primary" size="md">
          See the trip
        </Button>
        <Button href="/waitlist" variant="secondary" size="md">
          Join the list
        </Button>
      </div>
    </div>
  );
}
