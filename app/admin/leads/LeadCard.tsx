import Link from "next/link";
import { Button, Select, Textarea } from "@/components/ui";
import { textOpener } from "@/lib/email/trip-request";
import { formatUsPhone } from "@/lib/phone";
import { tripIdeaBySlug } from "@/lib/trip-ideas";
import { LEAD_STATUSES, groupSizeLabel, leadStatusLabel, sourceChannel, sourceSummary } from "@/lib/trip-request";
import type { Database } from "@/types/supabase";
import { updateLead } from "./actions";

type Lead = Database["public"]["Tables"]["trip_requests"]["Row"];

/*
 * One trip request in /admin/leads: Text, Call and Email first, how long a new
 * one has waited, what they told us and where they came from, then the status
 * and notes form. Its own file so the list page stays about the list.
 */

const WHEN = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "America/Chicago",
});

/** "14 min", "3 hr", "2 days": how long a lead has been waiting. */
function waited(fromIso: string, now: number): string {
  const minutes = Math.max(0, Math.floor((now - new Date(fromIso).getTime()) / 60_000));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours} hr`;
  return `${Math.floor(hours / 24)} days`;
}

export default function LeadCard({ lead, filter, now }: { lead: Lead; filter: string | null; now: number }) {
  const idea = tripIdeaBySlug(lead.trip_idea);
  const source = {
    src: lead.src,
    utmSource: lead.utm_source,
    utmMedium: lead.utm_medium,
    utmCampaign: lead.utm_campaign,
    utmContent: lead.utm_content,
    utmTerm: lead.utm_term,
    fbclid: lead.fbclid,
    referrer: lead.referrer,
  };
  const channel = sourceChannel(source);
  const came = sourceSummary(source);
  const firstName = lead.name.split(" ")[0] ?? lead.name;
  const all: [string, React.ReactNode][] = [
    ["Group", lead.organization],
    ["How many", lead.group_size ? `${groupSizeLabel(lead.group_size)} people` : null],
    ["When", lead.dates],
    ["Where", lead.destinations],
    ["Trip idea", idea ? <Link key="idea" href={`/ideas/${idea.slug}`}>{idea.name}</Link> : null],
    ["Ambassador", lead.referral_code],
    ["Sent from", lead.source_path ?? "unknown"],
    ["Came in on", came || null],
  ];
  const facts = all.filter(([, value]) => Boolean(value));
  const isNew = lead.status === "new";

  return (
    <li id={`lead-${lead.id}`} className="scroll-mt-28 border border-[--rule] bg-[--surface-raised]">
      <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-2 border-b border-[--rule] px-5 py-4">
        <div className="min-w-0">
          <p className="m-0 font-display text-lede font-medium text-[--text]">{lead.name}</p>
          <p className="m-0 mt-1 font-body text-body-s text-[--text-secondary]">
            {formatUsPhone(lead.phone)}
            {", "}
            {lead.email}
            {channel && `, from ${channel}`}
          </p>
        </div>
        <p className="t-micro m-0 text-[--text-muted]">
          {isNew && <span className="text-[--flag-ink]">Waiting {waited(lead.created_at, now)}. </span>}
          <time dateTime={lead.created_at}>{WHEN.format(new Date(lead.created_at))} CT</time>
        </p>
      </div>

      {/* Text, call or email straight from the card. Text opens Messages with
          the same first line as the alert email. */}
      <div className="flex flex-wrap gap-2 border-b border-[--rule] px-5 py-3">
        <Button href={`sms:${lead.phone}?&body=${encodeURIComponent(textOpener(firstName))}`} variant="primary" size="sm">
          Text {firstName}
        </Button>
        <Button href={`tel:${lead.phone}`} variant="secondary" size="sm">
          Call
        </Button>
        <Button href={`mailto:${lead.email}`} variant="secondary" size="sm">
          Email
        </Button>
      </div>

      <div className="grid gap-6 px-5 py-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div>
          {facts.length > 0 && (
            <dl className="m-0 grid grid-cols-[6.5rem_minmax(0,1fr)] gap-x-4 gap-y-2">
              {facts.map(([term, value]) => (
                <div key={term} className="contents">
                  <dt className="t-micro pt-0.5 text-[--text-muted]">{term}</dt>
                  <dd className="m-0 break-words font-body text-body-s text-[--text]">{value}</dd>
                </div>
              ))}
            </dl>
          )}
          {lead.notes && (
            <div className="mt-5">
              <p className="t-micro m-0 text-[--text-muted]">Anything else</p>
              <p className="m-0 mt-1 whitespace-pre-line font-body text-body-s text-[--text]">{lead.notes}</p>
            </div>
          )}
        </div>

        <form action={updateLead} className="flex flex-col gap-3">
          <input type="hidden" name="id" value={lead.id} />
          <input type="hidden" name="filter" value={filter ?? ""} />
          <label className="t-micro text-[--text-secondary]" htmlFor={`status-${lead.id}`}>
            Status
          </label>
          <Select id={`status-${lead.id}`} name="status" defaultValue={lead.status}>
            {LEAD_STATUSES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </Select>
          <label className="t-micro text-[--text-secondary]" htmlFor={`notes-${lead.id}`}>
            Notes
          </label>
          <Textarea id={`notes-${lead.id}`} name="admin_notes" rows={3} maxLength={4000} defaultValue={lead.admin_notes ?? ""} />
          <div className="flex items-center justify-between gap-4">
            <p className="t-micro m-0 text-[--text-muted]">
              {leadStatusLabel(lead.status)} since {WHEN.format(new Date(lead.status_changed_at))}
            </p>
            <Button type="submit" variant="secondary" size="sm">
              Save
            </Button>
          </div>
        </form>
      </div>
    </li>
  );
}
