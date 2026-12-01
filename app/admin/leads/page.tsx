import type { Metadata } from "next";
import Link from "next/link";
import { Alert, Button, Select, Textarea } from "@/components/ui";
import { createAdminClient } from "@/lib/supabase/admin";
import { flashText } from "@/lib/flash";
import { formatUsPhone } from "@/lib/phone";
import { tripIdeaBySlug } from "@/lib/trip-ideas";
import {
  LEAD_STATUSES,
  budgetLabel,
  contactMethodLabel,
  datesSummary,
  groupSizeLabel,
  groupTypeLabel,
  isLeadStatus,
  leadStatusLabel,
  roleLabel,
  vibeLabel,
} from "@/lib/trip-request";
import type { Database } from "@/types/supabase";
import { EmptyState, PageHeader } from "../admin-ui";
import { updateLead } from "./actions";
import { LEAD_FLASH_DONE, LEAD_FLASH_ERRORS } from "./flash";

export const metadata: Metadata = { title: "Leads" };
export const dynamic = "force-dynamic";

type Lead = Database["public"]["Tables"]["trip_requests"]["Row"];

/*
 * Custom trip requests from "Plan your trip" (1 December 2026), newest first,
 * each with its status and the team's notes. Every request also arrived as an
 * email to bookings@; this is where it is worked: new, contacted, quoted,
 * booked or lost.
 *
 * A card per request rather than a table: a request is a dozen short answers,
 * and a row that wide scrolls sideways on the phone it will usually be read on.
 * The ambassador credited (from their ?ref= link) is shown with the code; what
 * an ambassador earns on a custom trip is decided by the team, not here.
 */

const LIMIT = 500;

export default async function LeadsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const rawFilter = Array.isArray(params.status) ? params.status[0] : params.status;
  const filter = isLeadStatus(rawFilter) ? rawFilter : null;
  const error = flashText(LEAD_FLASH_ERRORS, params.error, "Something went wrong.");
  const done = flashText(LEAD_FLASH_DONE, params.done);

  const admin = createAdminClient();
  const [listResult, countResult] = await Promise.all([
    (filter
      ? admin.from("trip_requests").select("*").eq("status", filter)
      : admin.from("trip_requests").select("*")
    )
      .order("created_at", { ascending: false })
      .limit(LIMIT),
    admin.from("trip_requests").select("status"),
  ]);

  // PGRST205 / 42P01: the table is not there yet. Say what to run rather than
  // showing an empty list that looks like "no leads".
  const missing = listResult.error && ["PGRST205", "42P01"].includes(listResult.error.code ?? "");
  if (listResult.error && !missing) {
    console.error(`/admin/leads: ${listResult.error.code} ${listResult.error.message}`);
  }
  const leads: Lead[] = listResult.data ?? [];
  const counts = new Map<string, number>();
  for (const row of countResult.data ?? []) counts.set(row.status, (counts.get(row.status) ?? 0) + 1);
  const total = countResult.data?.length ?? 0;

  return (
    <main className="shell pb-24">
      <PageHeader
        eyebrow="Plan your trip"
        title="Leads"
        lede="Custom trip requests, newest first. Each one also arrived by email to bookings@."
        actions={
          !missing && total > 0 ? (
            <Button href="/admin/leads/export" variant="secondary" size="sm">
              Download CSV
            </Button>
          ) : undefined
        }
      />

      {error && (
        <Alert tone="error" className="mt-6">
          {error}
        </Alert>
      )}
      {done && (
        <Alert tone="success" className="mt-6">
          {done}
        </Alert>
      )}

      {missing ? (
        <div className="mt-8">
          <EmptyState title="The leads table isn't in the database yet">
            Run prisma/migrations/20261201120000_trip_requests/migration.sql in the Supabase SQL editor. Until then
            every request still reaches bookings@ by email, marked NOT SAVED.
          </EmptyState>
        </div>
      ) : (
        <>
          <nav aria-label="Filter by status" className="mt-6 flex flex-wrap gap-x-5 gap-y-2">
            <FilterLink href="/admin/leads" active={!filter} label={`All (${total})`} />
            {LEAD_STATUSES.map((s) => (
              <FilterLink
                key={s.value}
                href={`/admin/leads?status=${s.value}`}
                active={filter === s.value}
                label={`${s.label} (${counts.get(s.value) ?? 0})`}
              />
            ))}
          </nav>

          {leads.length === 0 ? (
            <div className="mt-8">
              <EmptyState title={filter ? `Nothing ${leadStatusLabel(filter).toLowerCase()}` : "No requests yet"}>
                Requests from /plan and the home page land here.
              </EmptyState>
            </div>
          ) : (
            <ol className="m-0 mt-8 flex list-none flex-col gap-6 p-0">
              {leads.map((lead) => (
                <LeadCard key={lead.id} lead={lead} filter={filter} />
              ))}
            </ol>
          )}
          {leads.length === LIMIT && (
            <p className="mt-6 font-body text-body-s text-[--text-secondary]">
              Showing the newest {LIMIT}. The CSV has every request.
            </p>
          )}
        </>
      )}
    </main>
  );
}

function FilterLink({ href, active, label }: { href: string; active: boolean; label: string }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={
        "t-micro py-1 no-underline transition-colors duration-fast " +
        (active ? "text-[--text] underline decoration-1 underline-offset-[6px]" : "text-[--text-secondary] hover:text-[--text]")
      }
    >
      {label}
    </Link>
  );
}

const WHEN = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "America/Chicago",
});

function LeadCard({ lead, filter }: { lead: Lead; filter: string | null }) {
  const idea = tripIdeaBySlug(lead.trip_idea);
  const where = [lead.destinations, lead.help_choose ? "wants help choosing" : null].filter(Boolean).join(", ");
  const campaign = [
    lead.src && `src=${lead.src}`,
    lead.utm_source && `utm_source=${lead.utm_source}`,
    lead.utm_medium && `utm_medium=${lead.utm_medium}`,
    lead.utm_campaign && `utm_campaign=${lead.utm_campaign}`,
    lead.referrer && `from ${lead.referrer}`,
  ].filter(Boolean);
  const facts: [string, React.ReactNode][] = [
    ["Group", `${groupTypeLabel(lead.group_type)}, ${groupSizeLabel(lead.group_size)} people`],
    ["School", [lead.school, lead.organization].filter(Boolean).join(", ")],
    ["When", datesSummary({ dateStart: lead.date_start, dateEnd: lead.date_end, datesFlexible: lead.dates_flexible })],
    ["Where", where],
    ...(lead.vibes.length > 0 ? ([["Into", lead.vibes.map(vibeLabel).join(", ")]] as [string, string][]) : []),
    ["Budget", `${budgetLabel(lead.budget)} per person`],
    ...(idea ? ([["Trip idea", <Link key="idea" href={`/ideas/${idea.slug}`}>{idea.name}</Link>]] as [string, React.ReactNode][]) : []),
    ...(lead.referral_code ? ([["Ambassador", lead.referral_code]] as [string, string][]) : []),
    ["Sent from", lead.source_path ?? "unknown"],
    ...(campaign.length > 0 ? ([["Came in on", campaign.join(", ")]] as [string, string][]) : []),
  ];

  return (
    <li id={`lead-${lead.id}`} className="scroll-mt-28 border border-[--rule] bg-[--surface-raised]">
      <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-3 border-b border-[--rule] px-5 py-4">
        <div className="min-w-0">
          <p className="m-0 font-display text-lede font-medium text-[--text]">
            {lead.name} <span className="font-body text-body-s font-normal text-[--text-secondary]">{roleLabel(lead.role)}</span>
          </p>
          <p className="m-0 mt-1 font-body text-body-s text-[--text-secondary]">
            Wants a {contactMethodLabel(lead.contact_method).toLowerCase()}
            {lead.phone && (
              <>
                {", "}
                <a href={`${lead.contact_method === "text" ? "sms" : "tel"}:${lead.phone}`} className="text-[--text]">
                  {formatUsPhone(lead.phone)}
                </a>
              </>
            )}
            {", "}
            <a href={`mailto:${lead.email}`} className="text-[--text]">
              {lead.email}
            </a>
          </p>
        </div>
        <p className="t-micro m-0 text-[--text-muted]">
          <time dateTime={lead.created_at}>{WHEN.format(new Date(lead.created_at))} CT</time>
        </p>
      </div>

      <div className="grid gap-6 px-5 py-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div>
          <dl className="m-0 grid grid-cols-[8rem_minmax(0,1fr)] gap-x-4 gap-y-2">
            {facts.map(([term, value]) => (
              <div key={term} className="contents">
                <dt className="t-micro pt-0.5 text-[--text-muted]">{term}</dt>
                <dd className="m-0 break-words font-body text-body-s text-[--text]">{value}</dd>
              </div>
            ))}
          </dl>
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
