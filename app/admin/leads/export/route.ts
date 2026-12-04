import { NextResponse } from "next/server";
import { getAdminUserId } from "@/lib/admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { toCsv } from "@/app/admin/csv";
import { tripIdeaBySlug } from "@/lib/trip-ideas";
import { groupSizeLabel, leadStatusLabel } from "@/lib/trip-request";

/*
 * Every custom trip request as one CSV, newest first. A route handler never
 * renders the admin layout, so the role is checked here first and anyone else
 * gets a bare 404. The file carries names, emails and phone numbers, so each
 * download is logged with the admin's id, as the ambassadors export does.
 */

export const dynamic = "force-dynamic";

const NO_STORE = {
  "Cache-Control": "no-store, max-age=0",
  "X-Robots-Tag": "noindex, nofollow",
};

export async function GET() {
  const adminId = await getAdminUserId();
  if (!adminId) return new NextResponse("Not found", { status: 404, headers: NO_STORE });

  const { data, error } = await createAdminClient()
    .from("trip_requests")
    .select("*")
    .order("created_at", { ascending: false });
  if (error || !data) {
    console.error(`/admin/leads/export: ${error?.code} ${error?.message}`);
    return new NextResponse("Leads could not be loaded", { status: 500, headers: NO_STORE });
  }
  console.info(`[admin-audit] leads export: admin=${adminId} rows=${data.length} at=${new Date().toISOString()}`);

  const header = [
    "Received",
    "Status",
    "Status since",
    "Name",
    "Phone",
    "Email",
    "Group",
    "How many",
    "When",
    "Where",
    "Anything else",
    "Trip idea",
    "Ambassador code",
    "Sent from",
    "src",
    "utm_source",
    "utm_medium",
    "utm_campaign",
    "utm_content",
    "utm_term",
    "fbclid",
    "Referrer",
    "Team notes",
  ];
  const rows = data.map((lead) => [
    lead.created_at,
    leadStatusLabel(lead.status),
    lead.status_changed_at,
    lead.name,
    lead.phone,
    lead.email,
    lead.organization,
    lead.group_size ? groupSizeLabel(lead.group_size) : null,
    lead.dates,
    lead.destinations,
    lead.notes,
    tripIdeaBySlug(lead.trip_idea)?.name ?? lead.trip_idea,
    lead.referral_code,
    lead.source_path,
    lead.src,
    lead.utm_source,
    lead.utm_medium,
    lead.utm_campaign,
    lead.utm_content,
    lead.utm_term,
    lead.fbclid,
    lead.referrer,
    lead.admin_notes,
  ]);

  const day = new Date().toISOString().slice(0, 10);
  return new NextResponse(toCsv(header, rows), {
    headers: {
      ...NO_STORE,
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="outrider-leads-${day}.csv"`,
    },
  });
}
