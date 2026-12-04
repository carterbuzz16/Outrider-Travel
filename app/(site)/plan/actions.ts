"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { checkRateLimit, FAIL_CLOSED } from "@/lib/rate-limit";
import { honeypotTripped } from "@/lib/honeypot";
import { clientIp } from "@/lib/client-ip";
import { sendEmail, getFromAddress } from "@/lib/email/send";
import { renderTripRequest, type TripRequestMeta } from "@/lib/email/trip-request";
import { lookupAmbassadorCode, referralCodeFromCookie } from "@/lib/referral";
import { getAppUrl } from "@/lib/site-url";
import { CONTACT } from "@/lib/site-content";
import { tripIdeaBySlug } from "@/lib/trip-ideas";
import {
  SITE_PATH,
  TRIP_REQUEST_ERRORS,
  cleanLeadSource,
  validateTripRequest,
  type CleanTripRequest,
  type TripRequestErrors,
  type TripRequestInput,
} from "@/lib/trip-request";
import type { Database } from "@/types/supabase";

/**
 * "Plan your trip": a custom trip request (1 December 2026; one short form
 * since 4 December).
 *
 * The point is speed to reply: Carter texts or calls within the hour. So the
 * row is written first (it is what /admin/leads works from) and then Carter is
 * emailed at once, with the number as tap-to-text and tap-to-call links at the
 * top. Either one is enough to count as received. If the table write fails,
 * the email carries the whole request and says it was not saved, so a lead is
 * never lost to a database hiccup; only when both fail is the visitor asked
 * to try again.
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

/**
 * Where the form was, and the visit's first-touch tags
 * (captureFirstTouch in components/ui/useWaitlistSignup.ts).
 */
export type PlanContext = {
  sourcePath?: string;
  idea?: string;
  src?: string;
  source?: string;
  medium?: string;
  campaign?: string;
  content?: string;
  term?: string;
  fbclid?: string;
  referrer?: string;
};

const FAILED: PlanResult = { ok: false, message: TRIP_REQUEST_ERRORS.failed };

type Row = Database["public"]["Tables"]["trip_requests"]["Insert"];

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
  const source = cleanLeadSource(context);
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

  const row: Row = {
    name: req.name,
    phone: req.phone,
    email: req.email,
    organization: req.organization,
    group_size: req.groupSize,
    dates: req.dates,
    destinations: req.destinations,
    notes: req.notes,
    source_path: sourcePath,
    trip_idea: idea?.slug ?? null,
    referral_code: referral?.code ?? null,
    src: source.src,
    utm_source: source.utmSource,
    utm_medium: source.utmMedium,
    utm_campaign: source.utmCampaign,
    utm_content: source.utmContent,
    utm_term: source.utmTerm,
    fbclid: source.fbclid,
    referrer: source.referrer,
  };

  // In order, not side by side: the email says whether the row was written,
  // and links straight to it.
  const savedId = await storeRequest(admin, row);
  const adminUrl = `${getAppUrl()}/admin/leads`;
  const notified = await notifyTeam(req, {
    sourcePath,
    ideaName: idea?.name ?? null,
    referral: referral ? `${referral.name} (${referral.code})` : null,
    source,
    leadUrl: savedId ? `${adminUrl}#lead-${savedId}` : adminUrl,
  }, savedId !== null);

  if (savedId === null && !notified) return FAILED;
  return { ok: true };
}

/** The new row's id, or null when it was not written. */
async function storeRequest(admin: ReturnType<typeof createAdminClient>, row: Row): Promise<string | null> {
  try {
    const { data, error } = await admin.from("trip_requests").insert(row).select("id").single();
    if (!error && data) return data.id;
    // 42P01 / PGRST205 mean the table is missing: the trip_requests SQL has
    // not been run on this database yet.
    console.error(`TRIP REQUEST NOT SAVED: ${error?.code} ${error?.message}`);
    return null;
  } catch (err) {
    console.error("TRIP REQUEST NOT SAVED: the insert threw.", err);
    return null;
  }
}

/** Where requests land: bookings@ (Carter, 1 December 2026: "it still sends to me"), overridable per environment. */
function inbox(): string {
  return process.env.LEADS_NOTIFY_TO || process.env.CONTACT_NOTIFY_TO || CONTACT.email;
}

async function notifyTeam(req: CleanTripRequest, meta: TripRequestMeta, saved: boolean): Promise<boolean> {
  try {
    const { subject, text, html } = renderTripRequest(req, meta, { saved });
    // The requester's address goes in reply-to, never in `from` (sending as
    // them would fail SPF on our domain), so Reply answers them.
    await sendEmail({ from: getFromAddress(), to: inbox(), replyTo: req.email, subject, text, html });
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
