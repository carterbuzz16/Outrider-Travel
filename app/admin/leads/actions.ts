"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { isLeadStatus } from "@/lib/trip-request";

/*
 * /admin/leads' one write: a request's status and the team's notes on it.
 * Behind requireAdmin like every admin action (a layout does not guard a
 * POST). Redirects carry a code, never a sentence (lib/flash.ts); the page
 * looks it up in LEAD_FLASH.
 */

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NOTES_MAX = 4000;

function back(filter: string | null, query: Record<string, string>): never {
  const params = new URLSearchParams(query);
  if (filter && isLeadStatus(filter)) params.set("status", filter);
  redirect(`/admin/leads?${params.toString()}${query.lead ? `#lead-${query.lead}` : ""}`);
}

export async function updateLead(formData: FormData) {
  const adminId = await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "");
  const notesRaw = String(formData.get("admin_notes") ?? "").replace(/\r\n?/g, "\n").trim();
  const filter = String(formData.get("filter") ?? "") || null;
  if (!ID.test(id)) back(filter, { error: "bad_lead" });
  if (!isLeadStatus(status)) back(filter, { error: "bad_status", lead: id });
  if (notesRaw.length > NOTES_MAX) back(filter, { error: "notes_long", lead: id });

  const admin = createAdminClient();
  const { data: current, error: readError } = await admin.from("trip_requests").select("status").eq("id", id).maybeSingle();
  if (readError || !current) back(filter, { error: "bad_lead" });

  const now = new Date().toISOString();
  const { error } = await admin
    .from("trip_requests")
    .update({
      status,
      admin_notes: notesRaw || null,
      updated_at: now,
      // Only a real move restarts the clock, so "contacted for 9 days" stays true.
      ...(current.status !== status && { status_changed_at: now }),
    })
    .eq("id", id);
  if (error) {
    console.error(`updateLead(${id}): ${error.code} ${error.message}`);
    back(filter, { error: "save_failed", lead: id });
  }
  console.info(`[admin-audit] lead ${id}: ${current.status} -> ${status} by admin=${adminId}`);

  revalidatePath("/admin/leads");
  back(filter, { done: "saved", lead: id });
}
