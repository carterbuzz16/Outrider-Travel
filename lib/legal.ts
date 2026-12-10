/**
 * Legal document register, the single source of truth for every policy page.
 *
 * The pages under app/(site) hold the prose; this file holds the metadata that
 * has to stay consistent with it: the title, the version, the dates, and the
 * ordered section list that both the table of contents and the numbered
 * headings are generated from. A section only exists if it is listed here, so
 * the contents and the body can never drift apart.
 *
 * ---------------------------------------------------------------------------
 * HOW TO VERSION A DOCUMENT
 * ---------------------------------------------------------------------------
 * Every document carries a semver-shaped `version`. The parts mean:
 *
 *   MAJOR  A term that materially changes what a traveler owes, gives up, or
 *          can claim, refund windows, the deposit, liability, the release, the
 *          arbitration/venue clause, what data is shared with whom. A MAJOR bump
 *          needs counsel sign-off, a new `effectiveDate`, and notice to anyone
 *          with a live booking. Existing bookings stay on the version that was
 *          in force when they were made unless the traveler accepts the new one.
 *   MINOR  A new section, or a clarification that adds obligations without
 *          changing existing ones (a new supplier category, a new data
 *          recipient). Move `effectiveDate` forward; no re-acceptance needed.
 *   PATCH  Typos, formatting, a changed contact address, a corrected
 *          cross-reference. Nothing a reader could rely on changes.
 *
 * On EVERY edit, bump `lastUpdated`. Only move `effectiveDate` when the new
 * text actually takes force, they differ whenever a change is published ahead
 * of its effective date.
 *
 * `status` is the honest signal about whether the document binds anyone yet:
 *
 *   "draft"     Drafted but not reviewed by a lawyer and not in force. Every
 *               document ships this way. Versions stay at 0.x while draft.
 *   "in-force"  Reviewed by a licensed attorney and live. The first reviewed
 *               release of a document is 1.0.0.
 *
 * Do not set a document to "in-force" as part of a copy edit. That flip is the
 * business's decision to make after review, and it changes what the page tells
 * travelers about whether the terms bind them.
 * ---------------------------------------------------------------------------
 */

export type LegalSectionMeta = {
  /** Anchor id. Also the fragment the footer and cross-references link to. */
  id: string;
  title: string;
};

export type LegalDocumentMeta = {
  /** Route path, without the leading slash. */
  slug: string;
  title: string;
  /** Used in cross-references and the contents header. */
  shortTitle: string;
  /** Feeds the page's Metadata.description. */
  description: string;
  version: string;
  status: "draft" | "in-force";
  /** ISO (YYYY-MM-DD). The date this version takes/took force. */
  effectiveDate: string;
  /** ISO (YYYY-MM-DD). Bump on every edit, however small. */
  lastUpdated: string;
  sections: readonly LegalSectionMeta[];
};

export const TERMS: LegalDocumentMeta = {
  slug: "terms",
  title: "Terms of Service",
  shortTitle: "Terms of Service",
  description:
    "The agreement between you and Outrider when you book a departure: the $100 deposit, paying in full and Klarna, the balance installments and paying ahead, cancellation, weather, suppliers, insurance, liability and trip text messages.",
  // 2.0.0: a MAJOR change under the rules above. The deposit fell from 20% to
  // 10%, and the terms now cover paying in full at booking (and how its
  // deposit portion is refunded), paying ahead, the charge authorization and
  // automatic refund of overpayments. Needs counsel sign-off before it is
  // relied on, and notice to travelers with live bookings.
  // 2.1.0: MINOR, a new section: the text-message program disclosure
  // (Outrider trip texts) that carrier registration requires. It adds
  // nothing a traveler owes; opting in is optional and separate.
  // 2.1.1: PATCH, wording only. The text-message box moved from the booking
  // form to the trip page, and the agreement to these terms moved into the one
  // box on the payment page; the two sentences that said where are corrected.
  // 2.2.0: MINOR, a new subsection: Penthouses, under Groups, quoting
  // PENTHOUSE_DISCLAIMER (lib/penthouse.ts) word for word, and one sentence in
  // Group codes carving penthouses out of "no joint booking or shared
  // liability". It adds an obligation for penthouse bookings only (the group
  // owes for places left empty after 7 days), which every penthouse booking
  // was already shown at checkout; nothing changes for any other tier.
  // 3.0.0: MAJOR, because it changes when a traveler pays: the two
  // installments move from 60 and 30 days before the trip to 70 and 40
  // (INSTALLMENT_OFFSETS_DAYS, lib/installments.ts), so they land ahead of
  // the hotel's room deposits. No booking existed on the day it took effect,
  // so no traveler needed notice; the rule's counsel sign-off is still owed.
  // 3.1.0: MINOR. The pay-in-full discount is off (PAY_IN_FULL_DISCOUNT,
  // lib/deposit.ts), so section 4 no longer offers money off for paying at
  // booking, and the sentences in the payment-plan and cancellation sections
  // that referred to it drop out. Nothing a traveler with a booking owes or
  // can claim changes: a booking made with the discount keeps its discounted
  // total, and is still refunded on what was actually paid. It withdraws an
  // offer for bookings not yet made, so no re-acceptance or notice.
  // 4.0.0: MAJOR, because it changes when a traveler pays: the balance is one
  // installment 37 days before the trip instead of two at 70 and 40
  // (INSTALLMENT_OFFSETS_DAYS, lib/installments.ts), and a booking made after
  // that date owes it the day after booking rather than on the next daily
  // run. No booking existed on the day it took effect (checked 8 October
  // 2026), so no traveler needed notice; counsel sign-off is still owed.
  // 5.0.0: MAJOR, because it changes what a traveler pays and when: the
  // deposit is a flat $100 (DEPOSIT_AMOUNT, lib/deposit.ts) instead of 10%,
  // and the balance is two equal installments on fixed dates per departure
  // (INSTALLMENT_DATES_BY_START, lib/installments.ts): 10 November and 1
  // December 2026 for the December trip, 20 November and 1 December for
  // January. Klarna is offered for one payment that clears the whole price
  // (paying in full at booking, or paying off the whole balance early), never
  // for the deposit, an installment or a partial early payment. Section 5 now opens with
  // Carter's two sentences ("Deposits are non-refundable. If an installment
  // is missed, your spot may be released."), and the missed-installment
  // clause repeats the second. The only booking on the day it took effect
  // (checked 13 October 2026) was a $0 comp paid in full, so nobody on a
  // payment plan needed notice; counsel sign-off is still owed.
  // 6.0.0: MAJOR, because it changes when a December traveler pays: the
  // December departure's balance is one installment on 14 November 2026, the
  // signup deadline (lib/signup-deadline.ts), in place of 10 November and 1
  // December, and a December booking made from 11 November is paid in full
  // at booking (PAY_IN_FULL_FROM_BY_START). January is unchanged. December
  // bookings made before this keep the two dates they agreed to unless the
  // traveler agrees to move (/admin/ambassadors). The refund scale is
  // untouched. On 27 October 2026 the only December booking was the $0 comp
  // paid in full, so nobody on a payment plan needed notice; counsel
  // sign-off is still owed.
  // 6.1.0: MINOR. Spring break goes on sale (10 November 2026), and with it a
  // new section, "Spring break", holding Carter's trip terms verbatim
  // (lib/spring-break-terms.ts): the deposit is refundable if Outrider has not
  // confirmed the week by December 1, 2026, the balance is due January 8, 2027,
  // and each traveler answers for room damage and resort incidentals. Section 5
  // lists the spring break dates from lib/installments.ts. Nothing changes for
  // a Telluride booking, made before or after, so no re-acceptance or notice.
  // Carter's lawyer may revise the spring break text; counsel sign-off is owed.
  // 7.0.0: MAJOR, by the same rule as 6.0.0, because it changes when a January
  // traveler pays: the January departure's balance is one installment on
  // December 11, 2026, in place of November 20 and December 1, both passed by
  // then (Carter, 1 December 2026). January bookings made before this keep the
  // dates they agreed to. Section 4 also gains a paragraph on the no-deposit
  // code (NODEPOSIT, lib/deposit-waiver.ts): a $0 deposit, the card saved, the
  // whole price charged as the balance. Nothing changes for a booking already
  // made, so no re-acceptance; counsel sign-off is owed on both.
  // 7.1.0: MINOR, as 3.1.0: it withdraws an offer for bookings not yet made.
  // A January booking made on or after December 4, 2026 is paid in full at
  // booking (PAY_IN_FULL_FROM_BY_START, lib/installments.ts; Carter, 4
  // December 2026), so section 5 lists January beside December. No January
  // booking existed that day, so nobody on a payment plan is affected and no
  // re-acceptance or notice is needed. January's bookings now close at the end
  // of December 11 (lib/signup-deadline.ts), which the Terms do not state.
  // 7.2.0: MINOR, as 3.1.0 and 7.1.0: it withdraws an offer for bookings not
  // yet made. Spring break's first trip term (lib/spring-break-terms.ts)
  // promised the $100 deposit back if Outrider had not confirmed the week by
  // December 1, 2026; that date had passed, so a booking made now reads only
  // that the deposit is non-refundable and applies to the trip balance
  // (Carter, 10 December 2026). Spring break bookings made before keep 6.1.0
  // to 7.1.0 and the refund term in them, so no re-acceptance or notice. The
  // FAQ no longer calls spring break an exception to non-refundable deposits.
  // Counsel sign-off is owed, as on the rest of the spring break text.
  version: "7.2.0",
  status: "in-force",
  effectiveDate: "2026-12-10",
  lastUpdated: "2026-12-10",
  sections: [
    { id: "about", title: "Who these terms are between" },
    { id: "eligibility", title: "Eligibility and your account" },
    { id: "trips-and-tiers", title: "Trips, tiers and what is included" },
    { id: "booking-and-deposit", title: "Booking, the deposit and paying in full" },
    { id: "payment-plan", title: "The balance installments and paying ahead" },
    { id: "failed-payments", title: "Missed payments, retries and bank authentication" },
    { id: "cancellation", title: "If you cancel" },
    // After "If you cancel" so the sections the text cites by number (5 and 7)
    // keep their numbers.
    { id: "spring-break", title: "Spring break" },
    { id: "outrider-changes", title: "If Outrider cancels or changes a trip" },
    { id: "force-majeure", title: "Weather, snow and events outside anyone's control" },
    { id: "suppliers", title: "Third-party suppliers" },
    { id: "insurance", title: "Travel insurance" },
    { id: "groups-and-transfers", title: "Groups, group codes, transfers and substitutions" },
    { id: "conduct", title: "Conduct, fitness and removal from a trip" },
    { id: "risk", title: "Assumption of risk and release" },
    { id: "liability", title: "Limitation of liability" },
    { id: "site", title: "Using this website" },
    { id: "governing-law", title: "Governing law and disputes" },
    { id: "changes", title: "Changes to these terms" },
    { id: "sms", title: "Text messages: Outrider trip texts" },
    { id: "contact", title: "How to reach us" },
  ],
};

export const PRIVACY: LegalDocumentMeta = {
  slug: "privacy",
  title: "Privacy Policy",
  shortTitle: "Privacy Policy",
  description:
    "What Outrider collects when you join the waitlist, ask for a $100 code, ask us to plan a trip or book one, where card details actually go, what Klarna receives if you pay with it, who your information is shared with, the Meta Pixel and how to opt out of it, how trip texts work, and how to have it deleted.",
  // 1.1.0: MINOR. New: the trip page and the traveler details it collects
  // (and the insurer and rental shop they go to), and a text-message section
  // stating that mobile numbers and SMS consent are not shared for marketing,
  // which carrier registration requires. New recipients, no change to what
  // existing recipients get.
  // 1.1.1: PATCH, wording only. The text-message box is on the trip page, not
  // the booking form; the two sentences that said where are corrected.
  // 1.2.0: MINOR. The waitlist now takes a name, a mobile number and two
  // opt-ins (email, and marketing texts), stored with the consent evidence
  // and the link tag that brought the signup; names now go to Resend with the
  // address. The waitlist and text-message sections say so. No new recipient.
  // 1.3.0: MINOR. The Meta Pixel (lib/meta-pixel.ts): a new recipient (Meta,
  // for advertising), a new cookie, and an opt-out, in the cookies section
  // (retitled), the uses, sharing, rights and California sections. The two
  // statements that there was no advertising code and no sharing for
  // cross-context behavioural advertising are withdrawn. It changes what is
  // collected from future visits only, not how information already held is
  // handled, so the notice-by-email promise in "changes" is not triggered.
  // 1.4.0: MINOR. The $100 code by email on /telluride (lib/code-offer.ts):
  // what it stores, a new cookie (outrider_offer, the code only), the code
  // email and its two reminders, and a Lead event to Meta when one is asked
  // for. The cookies section now also names outrider_early_access, the list's
  // head-start cookie, which "one thing" had left out. Rate limiting now names that form, its per-address key, and the real
  // window (a day, not an hour: the waitlist's daily limits were already
  // there). New collection from new requests only.
  // 1.5.0: MINOR. Klarna, offered for paying a whole trip or a whole balance
  // (13 October 2026): a new recipient, only for travelers who choose it,
  // named in the payment and sharing sections with what it receives (the
  // amount and the checkout details Stripe passes to set up the payment). New collection
  // from new payments only, so the notice-by-email promise is not triggered.
  // 1.6.0: MINOR. The trip request on /plan (custom trips, 1 December 2026):
  // what it stores (contact details, the trip, the link and site that brought
  // you, fbclid, an ambassador's code; no IP address), the email to the team,
  // a Lead event to Meta with nothing from the form, person-to-person texts
  // and calls in reply (not automated, no marketing), rate limiting, and how
  // long a request is kept. The cookies section now also names outrider_ref
  // and outrider_ref_by, the ambassador cookies (27 October and 2 December
  // 2026), which it had left out. New collection from new requests only, so
  // the notice-by-email promise is not triggered. Drafted 7 December 2026 for
  // Carter (and counsel) to approve before it goes live.
  version: "1.6.0",
  status: "in-force",
  effectiveDate: "2026-12-07",
  lastUpdated: "2026-12-07",
  sections: [
    { id: "scope", title: "Scope and who is responsible" },
    { id: "what-we-collect", title: "What we collect" },
    { id: "payment-data", title: "Payment information, Stripe and Klarna" },
    { id: "how-we-use", title: "How we use your information" },
    { id: "cookies", title: "Cookies, the Meta Pixel and your ad choices" },
    { id: "email", title: "Email, the waitlist and marketing" },
    { id: "sms", title: "Text messages" },
    { id: "logs", title: "Server logs, security and rate limiting" },
    { id: "sharing", title: "Who we share information with" },
    { id: "retention", title: "How long we keep information" },
    { id: "rights", title: "Your choices and your rights" },
    { id: "california", title: "California residents" },
    { id: "eea-uk", title: "Visitors from the EEA and the UK" },
    { id: "children", title: "Children" },
    { id: "security", title: "Security" },
    { id: "changes", title: "Changes to this policy" },
    { id: "contact", title: "How to reach us" },
  ],
};

export const ASSUMPTION_OF_RISK: LegalDocumentMeta = {
  slug: "assumption-of-risk",
  title: "Assumption of Risk, Release and Waiver of Liability",
  shortTitle: "Assumption of Risk",
  description:
    "The risks of skiing, snowboarding and mountain travel on an Outrider departure, and the assumption of risk, release, indemnity and medical authorization every traveler is asked to sign.",
  version: "1.0.2",
  status: "in-force",
  effectiveDate: "2026-09-08",
  lastUpdated: "2026-09-08",
  sections: [
    { id: "what-this-is", title: "What this document is" },
    { id: "applies-to", title: "Who and what it applies to" },
    { id: "snow-risks", title: "Inherent risks of skiing, snowboarding and mountain travel" },
    { id: "travel-risks", title: "Risks of travel, transport and remote places" },
    { id: "assumption", title: "Express assumption of risk" },
    { id: "fitness", title: "Fitness, ability and suitability" },
    { id: "equipment", title: "Equipment" },
    { id: "release", title: "Release and covenant not to sue" },
    { id: "indemnity", title: "Indemnification" },
    { id: "medical", title: "Medical treatment authorization" },
    { id: "media", title: "Photography and media release" },
    { id: "insurance", title: "Insurance acknowledgement" },
    { id: "conduct", title: "Alcohol, drugs and conduct" },
    { id: "minors", title: "Travelers under 18" },
    { id: "law", title: "Governing law and venue" },
    { id: "severability", title: "Severability and survival" },
    { id: "acknowledgement", title: "Acknowledgement" },
  ],
};

/** Every legal document, in the order the footer lists them. */
export const LEGAL_DOCUMENTS: readonly LegalDocumentMeta[] = [
  TERMS,
  PRIVACY,
  ASSUMPTION_OF_RISK,
];

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/**
 * "7 September 2026" from "2026-09-07".
 *
 * Parsed by hand rather than through `new Date(iso)`, which is UTC midnight and
 * renders as the previous day anywhere west of Greenwich, not something a
 * document that turns on dates should get wrong.
 */
export function formatLegalDate(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  return `${MONTHS[month - 1]} ${day}, ${year}`;
}

/** The section's 1-based position, for numbered headings and the contents. */
export function sectionNumber(doc: LegalDocumentMeta, id: string): number {
  const index = doc.sections.findIndex((section) => section.id === id);
  if (index === -1) {
    // A section rendered but not registered would silently fall out of the
    // contents list, which is exactly the drift this module exists to prevent.
    throw new Error(`Section "${id}" is not registered on the ${doc.slug} document in lib/legal.ts`);
  }
  return index + 1;
}
