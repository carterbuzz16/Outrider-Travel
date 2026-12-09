import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";
import type { CheckoutErrorCode } from "@/lib/flash";

type Admin = SupabaseClient<Database>;

/*
 * -- No-deposit codes (1 December 2026) ------------------------------------------
 *
 * NODEPOSIT, for the Travel Tuesday email: a spring break booking with it puts
 * $0 down instead of $100. It is not a discount. The price is the same, and the
 * whole of it is the balance, charged on January 8, 2027 in one payment (or
 * paid off with Klarna from the bookings page), exactly as after a deposit.
 *
 * The code is a discount_codes row with waives_deposit set, limited to the two
 * spring break weeks by trip_ids, and it expires at the end of Friday 4
 * December, Central (deposit_waiver_codes migration; scripts/nodeposit-code.sql
 * makes it). Its uses are discount_redemptions rows of kind 'deposit_waiver',
 * beside the booking's discount and its ambassador's credit, so one booking
 * can carry all three.
 *
 * How it reaches checkout: the email's link, /bookings/new?line=spring-break&code=NODEPOSIT,
 * and after that the page carries it as ?waiver= and posts it in its own hidden
 * field, deposit_code. Spring break had no discount box then, so a traveler who
 * types it under "Ambassador code" has it moved here, as an ambassador's code
 * typed into the discount box is moved to Referred by. createBooking accepts
 * it from any of the three.
 *
 * What it changes: createBooking writes deposit_amount 0 and opens a Stripe
 * SetupIntent in place of the $100 PaymentIntent, so the card is saved with
 * nothing charged. Once it succeeds, handleSetupIntentSucceeded
 * (lib/payments.ts) does what a deposit's success does: saves the card as the
 * one the installments come off, moves the booking to deposit_paid, schedules
 * the balance and sends the confirmation. Everything after that (the cron,
 * early payments, Klarna, cancelling) is the ordinary deposit_paid booking.
 *
 * Only on the deposit plan: paying in full has no deposit to waive, and the
 * code is then set aside. Telluride keeps its $100 whatever is typed: the code
 * is refused there, with a message saying so.
 */

/** What deposit_waiver_status answers for a waiver code (deposit_waiver_codes migration). */
export type WaiverStatus = "ok" | "inactive" | "expired" | "trip" | "used";

/**
 * Whether `code` can waive the deposit on this trip for this traveler, now.
 * Null when it is not a no-deposit code at all, so the caller can let it be
 * read as whatever else it might be (a discount, an ambassador's code). Without
 * a trip it answers whether it is a live waiver anywhere.
 *
 * A failed read is null too, which leaves checkout exactly as it was before
 * waivers existed: the code is then refused as an unknown discount code, and
 * the $100 deposit stands.
 */
export async function depositWaiverStatus(
  admin: Admin,
  code: string,
  tripId?: string | null,
  userId?: string | null,
): Promise<WaiverStatus | null> {
  const { data, error } = await admin.rpc("deposit_waiver_status", {
    p_code: code,
    ...(tripId ? { p_trip: tripId } : {}),
    ...(userId ? { p_user: userId } : {}),
  });
  if (error) {
    console.error(`depositWaiverStatus(${code}): ${error.code} ${error.message}`);
    return null;
  }
  return isWaiverStatus(data) ? data : null;
}

function isWaiverStatus(value: unknown): value is WaiverStatus {
  return value === "ok" || value === "inactive" || value === "expired" || value === "trip" || value === "used";
}

/** Whether `code` is a no-deposit code at all, live or not. */
export async function isDepositWaiverCode(admin: Admin, code: string): Promise<boolean> {
  return (await depositWaiverStatus(admin, code)) !== null;
}

/** The ?error= code createBooking sends a refused waiver back with (lib/flash.ts). */
export function waiverErrorCode(status: WaiverStatus | null): CheckoutErrorCode {
  switch (status) {
    case "expired":
      return "deposit_code_expired";
    case "trip":
      return "deposit_code_trip";
    case "used":
      return "deposit_code_used";
    default:
      return "deposit_code_invalid";
  }
}

/**
 * The line the booking page shows beside a refused waiver, before anything is
 * posted. The same words as the ?error= messages, without "Nothing was
 * charged", since nothing has been tried yet.
 */
export const WAIVER_REFUSED: Record<Exclude<WaiverStatus, "ok">, string> = {
  expired: "That no-deposit code has expired. The $100 deposit applies.",
  trip: "That no-deposit code is for spring break only. The $100 deposit applies.",
  used: "That no-deposit code has been used up. The $100 deposit applies.",
  inactive: "That no-deposit code didn't work. The $100 deposit applies.",
};

export type WaiverClaim = { ok: true } | { ok: false; reason: "used" | "invalid" };

/**
 * Puts the waiver on a pending booking, race-safely, under the code's lock
 * (claim_deposit_waiver). "used" means its last use went to someone else since
 * the page read it; "invalid" covers everything else (expired, switched off,
 * another trip, the booking no longer pending).
 */
export async function claimDepositWaiver(admin: Admin, code: string, bookingId: string): Promise<WaiverClaim> {
  const { error } = await admin.rpc("claim_deposit_waiver", { p_code: code, p_booking: bookingId });
  if (!error) return { ok: true };
  if (error.message.includes("deposit_waiver_used")) return { ok: false, reason: "used" };
  if (!error.message.includes("deposit_waiver_invalid")) {
    console.error(`claimDepositWaiver(${code}, ${bookingId}): ${error.code} ${error.message}`);
  }
  return { ok: false, reason: "invalid" };
}

/** The waiver code on a booking, if it has one. */
export async function bookingWaiverCode(admin: Admin, bookingId: string): Promise<string | null> {
  const { data } = await admin
    .from("discount_redemptions")
    .select("code")
    .eq("booking_id", bookingId)
    .eq("kind", "deposit_waiver")
    .maybeSingle();
  return data?.code ?? null;
}
