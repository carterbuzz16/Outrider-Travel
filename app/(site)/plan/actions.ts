"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { checkRateLimit, FAIL_CLOSED } from "@/lib/rate-limit";
import { honeypotTripped } from "@/lib/honeypot";
import { clientIp } from "@/lib/client-ip";
import { sendEmail, getFromAddress } from "@/lib/email/send";
import { renderTripRequest, type TripRequestMeta } from "@/lib/email/trip-request";
import { lookupAmbassadorCode, referralCodeFromCookie } from "@/lib/referral";
import { cleanSignupContext } from "@/lib/signup-context";
import { getAppUrl } from "@/lib/site-url";
import { CONTACT } from "@/lib/site-content";
import { tripIdeaBySlug } from "@/lib/trip-ideas";
import {
  TRIP_REQUEST_ERRORS,
  validateTripRequest,
  type CleanTripRequest,
  type TripRequestErrors,
  type TripRequestInput,
} from "@/lib/trip-request";
import type { Database } from "@/types/supabase";

/**
 * "Plan your trip" (1 December 2026): a custom trip request.
 *
 * Two destinations, like the ambassador application: the trip_requests table
 * is what the team works from (/admin/leads), and an email to bookings@ tells
 * Carter the moment it arrives. Either one is enough to count as received. If
 * the table write fails, the email carries the whole request and says it was
 * not saved, so a lead is never lost to a database hiccup; only when both fail
 * is the visitor asked to try again.
 *
 * An ambassador who sent the visitor gets the credit: their ?ref= link set the
 * outrider_ref cookie (middleware.ts), and any live ambassador code counts
 * here, the $400 ones included, because custom trips take no discount code on
 * the site. It is recorded on the row and in the email; what an ambassador
 * earns on a custom trip is the team's call, not this code's.
 */

export type PlanResult =
  | { ok: true }
  | { ok: false; message: string; fieldErrors?: TripRequestErrors };

/** Where the form was, and the visit's first-touch tags (useWaitlistSignup's captureFirstTouch). */
export type PlanContext = {
  sourcePath?: string;
  idea?: string;
  src?: string;
  source?: string;
  medium?: string;
  campaign?: string;
  referrer?: string;
};

const FAILED: PlanResult = { ok: false, message: TRIP_REQUEST_ERRORS.failed };

// A path on this site, as the form reports it: "/", "/plan", "/ideas/napa".
const SITE_PATH = /^\/[a-z0-9\-/]{0,100}$/;

export async function submitTripRequest(
  rawInput: TripRequestInput,
  rawContext?: PlanContext,
  /** The form's hidden trap field (lib/honeypot.ts). Empty from a person. */
  honeypot?: unknown,
): Promise<PlanResult> {
  // Checked before the rate limit, so someone fixing a mistyped number does
  // not spend their attempts on it.
  const checked = validateTripRequest(rawInput ?? {});
  if (!checked.ok) {
    return { ok: false, message: "Check the highlighted fields.", fieldErrors: checked.errors };
  }
  const req = checked.data;

  // A filled trap gets exactly what a real request gets, and nothing happens.
  // Before the limits, so a trapped script does not spend the allowance a real
  // visitor on the same network shares.
  if (honeypotTripped(honeypot)) return { ok: true };

  // Public and pre-auth, so throttled on IP and site-wide. Each pass writes a
  // row and emails the team, so all three fail closed. A chapter meeting is a
  // room of phones behind one address, hence 10 in ten minutes rather than the
  // contact form's 5 an hour; nobody planning one trip comes near it.
  const ip = await clientIp();
  if (!(await checkRateLimit(`plan:${ip}`, 10, 10 * 60, FAIL_CLOSED))) return FAILED;
  if (!(await checkRateLimit(`plan-ip-day:${ip}`, 30, 24 * 60 * 60, FAIL_CLOSED))) return FAILED;
  if (!(await checkRateLimit("plan:global", 300, 24 * 60 * 60, FAIL_CLOSED))) {
    console.error(
      "PLAN DAILY CAP: 300 trip requests in 24 hours (or the rate limiter failed closed). New requests are refused until the window rolls over.",
    );
    return FAILED;
  }

  const admin = createAdminClient();
  const context = rawContext && typeof rawContext === "object" ? rawContext : {};
  const tags = cleanSignupContext(context);
  const sourcePath = typeof context.sourcePath === "string" && SITE_PATH.test(context.sourcePath) ? context.sourcePath : null;
  const idea = tripIdeaBySlug(typeof context.idea === "string" ? context.idea : null) ?? null;

  // The cookie only ever holds a code the middleware already checked, but it
  // is checked again: the code may have been switched off since.
  let referral: { code: string; name: string } | null = null;
  try {
    referral = await lookupAmbassadorCode(admin, await referralCodeFromCookie());
  } catch (err) {
    console.error("Trip request: the referral lookup failed; saved without credit.", err);
  }

  const row: Database["public"]["Tables"]["trip_requests"]["Insert"] = {
    group_type: req.groupType,
    group_size: req.groupSize,
    school: req.school,
    organization: req.organization,
    date_start: req.dateStart,
    date_end: req.dateEnd,
    dates_flexible: req.datesFlexible,
    destinations: req.destinations,
    help_choose: req.helpChoose,
    vibes: req.vibes,
    budget: req.budget,
    name: req.name,
    email: req.email,
    phone: req.phone,
    role: req.role,
    contact_method: req.contactMethod,
    notes: req.notes,
    source_path: sourcePath,
    trip_idea: idea?.slug ?? null,
    referral_code: referral?.code ?? null,
    src: tags.src ?? null,
    utm_source: tags.source ?? null,
    utm_medium: tags.medium ?? null,
    utm_campaign: tags.campaign ?? null,
    referrer: tags.referrer ?? null,
  };

  // In order, not side by side: the email says whether the row was written.
  const saved = await storeRequest(admin, row);
  const notified = await notifyTeam(req, {
    sourcePath,
    ideaName: idea?.name ?? null,
    referral: referral ? `${referral.name} (${referral.code})` : null,
    src: row.src ?? null,
    utmSource: row.utm_source ?? null,
    utmMedium: row.utm_medium ?? null,
    utmCampaign: row.utm_campaign ?? null,
    referrer: row.referrer ?? null,
    adminUrl: `${getAppUrl()}/admin/leads`,
  }, saved);

  if (!saved && !notified) return FAILED;
  return { ok: true };
}

async function storeRequest(
  admin: ReturnType<typeof createAdminClient>,
  row: Database["public"]["Tables"]["trip_requests"]["Insert"],
): Promise<boolean> {
  try {
    const { error } = await admin.from("trip_requests").insert(row);
    if (!error) return true;
    // 42P01 / PGRST205 mean the table is missing: the trip_requests SQL has
    // not been run on this database yet.
    console.error(`TRIP REQUEST NOT SAVED: ${error.code} ${error.message}`);
    return false;
  } catch (err) {
    console.error("TRIP REQUEST NOT SAVED: the insert threw.", err);
    return false;
  }
}

/** Where requests land: bookings@ (Carter, 1 December 2026: "it still sends to me"), overridable per environment. */
function inbox(): string {
  return process.env.LEADS_NOTIFY_TO || process.env.CONTACT_NOTIFY_TO || CONTACT.email;
}

async function notifyTeam(req: CleanTripRequest, meta: TripRequestMeta, saved: boolean): Promise<boolean> {
  try {
    const { subject, text } = renderTripRequest(req, meta, { saved });
    // The requester's address goes in reply-to, never in `from` (sending as
    // them would fail SPF on our domain), so Reply answers them.
    await sendEmail({ from: getFromAddress(), to: inbox(), replyTo: req.email, subject, text });
    return true;
  } catch (err) {
    console.error(
      saved
        ? "Trip request notification failed (the request is saved in trip_requests):"
        : "TRIP REQUEST LOST: neither the table write nor the team email went through.",
      err,
    );
    return false;
  }
}
