import { formatUsPhone } from "@/lib/phone";
import {
  budgetLabel,
  contactMethodLabel,
  datesSummary,
  groupSizeLabel,
  groupTypeLabel,
  roleLabel,
  vibeLabel,
  type CleanTripRequest,
} from "@/lib/trip-request";

/** Where the request came from, beside what was typed. */
export type TripRequestMeta = {
  sourcePath: string | null;
  /** The trip idea's name, when "Plan this trip" carried one. */
  ideaName: string | null;
  /** The ambassador credited, as "Name (CODE)". */
  referral: string | null;
  src: string | null;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  referrer: string | null;
  /** /admin/leads on this deploy. */
  adminUrl: string;
};

/**
 * The team's note about a new custom trip request (app/(site)/plan/actions.ts
 * sends it to bookings@, which reaches Carter). Plain text, the facts one per
 * line so the subject and the first lines can be read from a phone lock
 * screen, which is how a lead gets answered inside the day the site promises.
 *
 * Unlike the ambassador note, the phone number is always in it: a request is
 * someone asking to be called or texted, and the number is what the reader
 * needs first. Reply answers the requester (reply-to). Pure, so the admin
 * preview (app/admin/emails) shows exactly what lands in the inbox.
 *
 * When the database write failed this email is the only record, so it says
 * so at the top.
 */
export function renderTripRequest(
  req: CleanTripRequest,
  meta: TripRequestMeta,
  { saved }: { saved: boolean },
): { subject: string; text: string } {
  const where = [req.destinations, req.helpChoose ? "wants help choosing" : null].filter(Boolean).join(", ");
  const lines = [
    ...(saved
      ? []
      : [
          "NOT SAVED: the database write failed, so this email is the only record of this request. Copy it somewhere before replying.",
          "",
        ]),
    `${req.name}, ${roleLabel(req.role)}`,
    `Wants to hear by: ${contactMethodLabel(req.contactMethod)}`,
    `Phone: ${req.phone ? formatUsPhone(req.phone) : "none given (asked for email)"}`,
    `Email: ${req.email}`,
    "",
    `Group: ${groupTypeLabel(req.groupType)}, ${groupSizeLabel(req.groupSize)} people`,
    `School: ${req.school}`,
    ...(req.organization ? [`Chapter or org: ${req.organization}`] : []),
    `When: ${datesSummary(req)}`,
    `Where: ${where}`,
    ...(req.vibes.length > 0 ? [`Into: ${req.vibes.map(vibeLabel).join(", ")}`] : []),
    `Budget per person: ${budgetLabel(req.budget)}`,
    ...(meta.ideaName ? [`Started from the trip idea: ${meta.ideaName}`] : []),
    ...(req.notes ? ["", "Anything else:", req.notes] : []),
    "",
    ...(meta.referral ? [`Ambassador: ${meta.referral}`] : []),
    `Sent from: ${meta.sourcePath ?? "unknown page"}`,
    ...sourceLine(meta),
    "",
    saved ? `Work it in ${meta.adminUrl}` : "Not in /admin/leads: add it by hand once the table is back.",
  ];

  return {
    subject: `Outrider: trip request from ${req.name} (${groupTypeLabel(req.groupType)}, ${req.school}, ${groupSizeLabel(req.groupSize)})`,
    text: lines.join("\n"),
  };
}

function sourceLine(meta: TripRequestMeta): string[] {
  const parts = [
    meta.src && `src=${meta.src}`,
    meta.utmSource && `utm_source=${meta.utmSource}`,
    meta.utmMedium && `utm_medium=${meta.utmMedium}`,
    meta.utmCampaign && `utm_campaign=${meta.utmCampaign}`,
    meta.referrer && `from ${meta.referrer}`,
  ].filter(Boolean);
  return parts.length > 0 ? [`Came in on: ${parts.join(", ")}`] : [];
}
