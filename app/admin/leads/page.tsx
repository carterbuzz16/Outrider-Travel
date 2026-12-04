import type { Metadata } from "next";
import Link from "next/link";
import { Alert, Button } from "@/components/ui";
import { createAdminClient } from "@/lib/supabase/admin";
import { flashText } from "@/lib/flash";
import { LEAD_STATUSES, isLeadStatus, leadStatusLabel } from "@/lib/trip-request";
import type { Database } from "@/types/supabase";
import { EmptyState, PageHeader } from "../admin-ui";
import LeadCard from "./LeadCard";
import { LEAD_FLASH_DONE, LEAD_FLASH_ERRORS } from "./flash";

export const metadata: Metadata = { title: "Leads" };
export const dynamic = "force-dynamic";

type Lead = Database["public"]["Tables"]["trip_requests"]["Row"];

/*
 * Trip requests from "Plan your trip" (/plan), newest first, each with its
 * status and Carter's notes. Every request also arrived as an email the moment
 * it was sent; this is where it is worked: new, contacted, booked or dead
 * (Carter's four, 4 December 2026).
 *
 * Built for answering from a phone within the hour: each card opens with Text
 * and Call, and a new lead says how long it has been waiting. A card per
 * request rather than a table, because a row that wide scrolls sideways on the
 * phone it will usually be read on. The ambassador credited (from their ?ref=
 * link) is shown with the code; what an ambassador earns on a custom trip is
 * decided by the team, not here.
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
  // Read once per render, for "waiting 14 min" on new leads.
  const now = Date.now();

  return (
    <main className="shell pb-24">
      <PageHeader
        eyebrow="Plan your trip"
        title="Leads"
        lede="Trip requests from /plan, newest first. Each one also arrived by email the moment it was sent."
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
            every request still arrives by email, marked NOT SAVED.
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
                <LeadCard key={lead.id} lead={lead} filter={filter} now={now} />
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
