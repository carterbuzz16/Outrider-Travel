import { renderEmailLayout, BRAND } from "@/lib/email/layout";
import { escapeHtml } from "@/lib/email/render-template";
import { formatUsPhone } from "@/lib/phone";
import {
  groupSizeLabel,
  sourceChannel,
  sourceSummary,
  type CleanTripRequest,
  type LeadSource,
} from "@/lib/trip-request";

/** Where the request came from, beside what was typed. */
export type TripRequestMeta = {
  sourcePath: string | null;
  /** The trip idea's name, when "Plan this trip" carried one. */
  ideaName: string | null;
  /** The ambassador credited, as "Name (CODE)". */
  referral: string | null;
  source: LeadSource;
  /** The lead in /admin/leads on this deploy, or the list when it was not saved. */
  leadUrl: string;
};

/**
 * The text Carter's phone opens with when he taps "Text" (4 December 2026).
 * A starting point he edits in Messages before sending, never sent by the
 * site. NEEDS REAL COPY: Carter's own opener, if he has one.
 */
export function textOpener(firstName: string): string {
  return `Hey ${firstName}, it's Carter from Outrider. Just got your trip request and would love to help plan it.`;
}

/**
 * The alert Carter gets the moment a trip request arrives
 * (app/(site)/plan/actions.ts sends it to bookings@, which reaches him).
 *
 * Built to be answered from a phone within the hour: the subject and the
 * preview say who and how many, and the first things in the email are two big
 * buttons, Text and Call, that open Messages (with a first line written) or
 * the dialer on the requester's number. Reply answers the requester by email
 * (reply-to). Pure, so the tests and any preview show exactly what lands.
 *
 * When the database write failed this email is the only record, so it says
 * so in the subject and at the top.
 */
export function renderTripRequest(
  req: CleanTripRequest,
  meta: TripRequestMeta,
  { saved }: { saved: boolean },
): { subject: string; text: string; html: string } {
  const firstName = req.name.split(" ")[0] ?? req.name;
  const phoneShown = formatUsPhone(req.phone);
  const size = req.groupSize ? `${groupSizeLabel(req.groupSize)} people` : null;
  const channel = sourceChannel(meta.source);
  const came = sourceSummary(meta.source);
  const smsUrl = `sms:${req.phone}?&body=${encodeURIComponent(textOpener(firstName))}`;
  const telUrl = `tel:${req.phone}`;

  // What they told us, in the form's order, blanks left out.
  const facts: [string, string][] = [
    ["Group", req.organization],
    ["How many", size],
    ["When", req.dates],
    ["Where", req.destinations],
    ["Trip idea", meta.ideaName],
  ].filter((pair): pair is [string, string] => Boolean(pair[1]));
  const origin: [string, string][] = [
    ["Ambassador", meta.referral],
    ["Sent from", meta.sourcePath ?? "unknown page"],
    ["Came in on", came || null],
  ].filter((pair): pair is [string, string] => Boolean(pair[1]));

  const subject = [
    saved ? "New lead" : "NOT SAVED lead",
    `: ${req.name}`,
    req.organization ? `, ${req.organization}` : "",
    size ? `, ${size}` : "",
    channel ? ` (${channel})` : "",
  ].join("");

  const notSaved =
    "NOT SAVED: the database write failed, so this email is the only record of this request. Copy it somewhere before replying.";

  const text = [
    ...(saved ? [] : [notSaved, ""]),
    `${req.name}`,
    `Text: ${smsUrl}`,
    `Call: ${phoneShown}`,
    `Email: ${req.email}`,
    "",
    ...facts.map(([k, v]) => `${k}: ${v}`),
    ...(req.notes ? ["", "Anything else:", req.notes] : []),
    "",
    ...origin.map(([k, v]) => `${k}: ${v}`),
    "",
    saved ? `Open it in leads: ${meta.leadUrl}` : "Not in /admin/leads: add it by hand once the table is back.",
  ].join("\n");

  const row = ([k, v]: [string, string]) =>
    `<tr><td style="padding:6px 16px 6px 0; vertical-align:top; width:96px; font-size:12px; font-weight:600; letter-spacing:1px; text-transform:uppercase; color:${BRAND.muted};">${escapeHtml(k)}</td><td style="padding:6px 0; vertical-align:top; font-size:16px; color:${BRAND.espresso};">${escapeHtml(v)}</td></tr>`;

  const bodyHtml = [
    saved
      ? ""
      : `<p style="margin:0 0 20px; padding:12px 16px; background-color:#F6E3D7; font-weight:600;">${escapeHtml(notSaved)}</p>`,
    // Full-width buttons, one above the other: a thumb finds them on a phone.
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 8px;">`,
    `<tr><td bgcolor="${BRAND.espresso}" style="background-color:${BRAND.espresso}; text-align:center;"><a href="${escapeHtml(smsUrl)}" style="display:block; padding:18px 24px; font-size:15px; font-weight:700; letter-spacing:1.5px; text-transform:uppercase; color:${BRAND.paper}; text-decoration:none;">Text ${escapeHtml(firstName)}</a></td></tr>`,
    `<tr><td style="height:10px; font-size:0; line-height:0;">&nbsp;</td></tr>`,
    `<tr><td style="border:2px solid ${BRAND.espresso}; text-align:center;"><a href="${escapeHtml(telUrl)}" style="display:block; padding:16px 24px; font-size:15px; font-weight:700; letter-spacing:1.5px; text-transform:uppercase; color:${BRAND.espresso}; text-decoration:none;">Call ${escapeHtml(phoneShown)}</a></td></tr>`,
    `</table>`,
    `<p style="margin:12px 0 24px; font-size:15px;"><a href="mailto:${escapeHtml(req.email)}" style="color:${BRAND.espresso};">${escapeHtml(req.email)}</a></p>`,
    facts.length > 0
      ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${facts.map(row).join("")}</table>`
      : `<p style="margin:0;">No trip details given. Ask on the call.</p>`,
    req.notes
      ? `<p style="margin:20px 0 4px; font-size:12px; font-weight:600; letter-spacing:1px; text-transform:uppercase; color:${BRAND.muted};">Anything else</p><p style="margin:0; white-space:pre-line;">${escapeHtml(req.notes)}</p>`
      : "",
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:20px;">${origin.map(row).join("")}</table>`,
  ].join("");

  const preheader = [phoneShown, req.destinations, req.dates].filter(Boolean).join(". ");

  return {
    subject,
    text,
    html: renderEmailLayout({
      eyebrow: saved ? "New lead" : "New lead, not saved",
      headline: req.name,
      preheader,
      bodyHtml,
      ...(saved && { ctaLabel: "Open in leads", ctaUrl: meta.leadUrl }),
      footerNote: "A trip request from outrider.travel/plan. You're getting this because it goes to the Outrider team.",
    }),
  };
}
