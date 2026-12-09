import "server-only";
import { cookies } from "next/headers";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";
import {
  REFERRAL_COOKIE,
  isLiveAmbassadorCode,
  isLiveAttributionCode,
  normalizeReferralCode,
  referralFirstName,
} from "@/lib/referral-cookie";

type Admin = SupabaseClient<Database>;

/*
 * Who referred a booking (27 October 2026). A booking can carry one
 * attribution code, an ambassador's $0 code, beside one discount code: STEIN
 * and CHPTR together take CHPTR's $150 off and still count for Steven Stein.
 * Both are claimed onto the booking by claim_discount_code, as
 * discount_redemptions rows of kind 'attribution' and 'discount'
 * (referrals_and_ambassadors migration). The attribution's `source` says how
 * it got there: 'link' from the ?ref= cookie (lib/referral-cookie.ts),
 * 'typed' into the Referred by box or the discount box, 'admin' from
 * /admin/ambassadors.
 */

export type Referral = { code: string; name: string };

/**
 * The live ambassador code `raw` names, with the ambassador's name for the
 * Referred by box, or null for anything else: unknown, switched off,
 * expired, or a code that takes money off. Every "no" looks the same, so the
 * box can never be used to find out whether a discount code exists.
 */
export async function lookupReferral(admin: Admin, raw: unknown): Promise<Referral | null> {
  const code = normalizeReferralCode(raw);
  if (!code) return null;
  const { data, error } = await admin
    .from("discount_codes")
    .select("code, amount, percent_off, active, expires_at, waives_deposit, ambassadors(name)")
    .eq("code", code)
    .maybeSingle();
  if (error) {
    console.error(`lookupReferral: ${error.code} ${error.message}`);
    return null;
  }
  if (!data || !isLiveAttributionCode(data)) return null;
  // A $0 code made without an ambassadors row still credits by its code.
  return { code: data.code, name: data.ambassadors?.name ?? data.code };
}

/**
 * The same box's lookup on spring break, where ambassadors' codes take nothing
 * off (Carter, 10 November 2026: "make sure it's just a tracking thing on
 * spring break"; its one discount is a code made for its weeks, such as ATO). There
 * every ambassador's code is a credit and takes nothing off, the twenty set to
 * $400 off for Telluride included, so this answers for any live code an
 * ambassador holds, as well as everything lookupReferral answers for. `free` is
 * false only for a money-off one: claim_discount_code would record that as a
 * discount at its full amount, so createBooking writes it as the credit at $0
 * instead. It still answers only for ambassadors' codes, which they hand out
 * themselves, so the box cannot be used to test other codes.
 */
export async function lookupAmbassadorCode(admin: Admin, raw: unknown): Promise<(Referral & { free: boolean }) | null> {
  const code = normalizeReferralCode(raw);
  if (!code) return null;
  const { data, error } = await admin
    .from("discount_codes")
    .select("code, amount, percent_off, active, expires_at, waives_deposit, ambassadors(name)")
    .eq("code", code)
    .maybeSingle();
  if (error) {
    console.error(`lookupAmbassadorCode: ${error.code} ${error.message}`);
    return null;
  }
  if (!data) return null;
  if (isLiveAttributionCode(data)) return { code: data.code, name: data.ambassadors?.name ?? data.code, free: true };
  if (data.ambassadors && isLiveAmbassadorCode(data)) return { code: data.code, name: data.ambassadors.name, free: false };
  return null;
}

/**
 * The Referred by box's lookup for a booking on spring break or not, the one
 * rule the checkout page and createBooking share. Off spring break it is
 * lookupReferral exactly, so Telluride's box works as it always has.
 */
export async function lookupReferralFor(
  admin: Admin,
  raw: unknown,
  springBreak: boolean,
): Promise<(Referral & { free: boolean }) | null> {
  if (springBreak) return lookupAmbassadorCode(admin, raw);
  const found = await lookupReferral(admin, raw);
  return found && { ...found, free: true };
}

/** The code in this browser's referral cookie, unchecked. */
export async function referralCodeFromCookie(): Promise<string | null> {
  return normalizeReferralCode((await cookies()).get(REFERRAL_COOKIE)?.value);
}

/**
 * The ambassador a spring break share link names (/sb/ADAMS, app/sb/[code]),
 * with the first name for "Invited by", or null. Any live code an ambassador
 * holds, whatever it takes off, as on the spring break page itself
 * (lookupAmbassadorCode); never a code with no ambassador behind it, so a
 * share link can't be made from a chapter code or NODEPOSIT.
 */
export async function lookupShareLink(admin: Admin, raw: unknown): Promise<{ code: string; firstName: string | null } | null> {
  const code = normalizeReferralCode(raw);
  if (!code) return null;
  const { data, error } = await admin
    .from("discount_codes")
    .select("code, active, expires_at, ambassadors!inner(name)")
    .eq("code", code)
    .maybeSingle();
  if (error) {
    console.error(`lookupShareLink: ${error.code} ${error.message}`);
    return null;
  }
  if (!data || !isLiveAmbassadorCode(data)) return null;
  return { code: data.code, firstName: referralFirstName(data.ambassadors?.name) };
}
