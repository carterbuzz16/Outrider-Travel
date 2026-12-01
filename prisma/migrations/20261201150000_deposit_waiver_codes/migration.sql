-- Deposit waiver codes (1 December 2026, for the Travel Tuesday email).
--
-- A code that sets a booking's deposit to $0 and takes nothing off the price:
-- NODEPOSIT, on the two spring break weeks, until the end of Friday 4 December
-- Central. The traveler still saves a card at checkout (a Stripe SetupIntent,
-- createBooking), and the whole balance comes off it on the trip's balance date,
-- exactly as it would after a $100 deposit.
--
-- It lives in discount_codes so the rules every code already has (active,
-- expires_at, max_uses, once_per_person) hold for it too, and its uses are
-- discount_redemptions rows of a third kind, 'deposit_waiver', beside the
-- booking's discount and its ambassador's credit:
--
--   discount        a code that takes money off (CHPTR, TRAVELTUESDAY)
--   attribution     a $0 code that records who sent the booking (STEIN)
--   deposit_waiver  a $0 code that takes the deposit away (NODEPOSIT)
--
-- So one booking can hold all three. Counting uses:
--
--   select count(*) from discount_redemptions r join bookings b on b.id = r.booking_id
--   where r.kind = 'deposit_waiver' and b.status in ('deposit_paid', 'paid_in_full');
--
-- A waiver code is never a discount and never an ambassador's credit, though
-- it is worth $0 like one: discount_code_value answers null for it, so
-- discount_code_amount and claim_discount_code refuse it, and the app's
-- isLiveAttributionCode (lib/referral-cookie.ts) leaves it out.
--
-- trip_ids limits any code to those trips (null: every trip). Only the waiver
-- uses it today.
--
-- Safe for the build already deployed: new columns have defaults, no function
-- changes its signature, and no existing code changes what it is worth (none is
-- a waiver and none has trip_ids). Safe to run twice.

-- 1. The columns --------------------------------------------------------------

ALTER TABLE public.discount_codes
  ADD COLUMN IF NOT EXISTS waives_deposit BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS trip_ids UUID[];

-- The SetupIntent that saves the card of a booking with no deposit. Its card
-- form, as payments.stripe_payment_intent_id is for a deposit's.
ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS stripe_setup_intent_id TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS bookings_stripe_setup_intent_id_key
  ON public.bookings (stripe_setup_intent_id)
  WHERE stripe_setup_intent_id IS NOT NULL;

DO $$
BEGIN
  -- A waiver takes nothing off the price.
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'discount_codes_waiver_takes_nothing_off') THEN
    ALTER TABLE public.discount_codes
      ADD CONSTRAINT discount_codes_waiver_takes_nothing_off
      CHECK (NOT waives_deposit OR (amount = 0 AND percent_off IS NULL));
  END IF;
END $$;

ALTER TABLE public.discount_redemptions DROP CONSTRAINT IF EXISTS discount_redemptions_kind_check;
ALTER TABLE public.discount_redemptions
  ADD CONSTRAINT discount_redemptions_kind_check
  CHECK (kind IN ('discount', 'attribution', 'deposit_waiver'));

-- 2. Waivers are not discounts, and a code can be for some trips only --------

CREATE OR REPLACE FUNCTION public.discount_code_value(p_code text, p_tier uuid)
 RETURNS numeric
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT CASE
    WHEN c.percent_off IS NULL THEN c.amount
    ELSE round(t.price * c.percent_off / 100.0, 2)
  END
  FROM public.discount_codes c
  LEFT JOIN public.tiers t ON t.id = p_tier
  WHERE c.code = p_code
    AND NOT c.waives_deposit
    AND (c.percent_off IS NULL OR t.id IS NOT NULL)
    AND (c.tier_id IS NULL OR c.tier_id = p_tier)
    AND (c.trip_ids IS NULL OR t.trip_id = ANY (c.trip_ids))
    AND (
      c.tier_name IS NULL
      OR upper(regexp_replace(btrim(t.name), '\s+', ' ', 'g'))
         = upper(regexp_replace(btrim(c.tier_name), '\s+', ' ', 'g'))
    );
$function$;

-- 3. Reading a waiver ---------------------------------------------------------
--
-- Null when p_code is not a waiver code at all, so the caller can tell "not
-- this kind of code" from "this code, but not now". Otherwise one word:
--
--   ok        usable on this trip, by this traveler, now
--   inactive  switched off
--   expired   past expires_at
--   trip      not for this trip (only asked when p_trip is given)
--   used      max_uses reached, or once_per_person and this traveler has used it
--
-- p_user leaves the traveler's own abandoned checkout out of the count, as
-- discount_code_amount does.

CREATE OR REPLACE FUNCTION public.deposit_waiver_status(p_code text, p_trip uuid DEFAULT NULL, p_user uuid DEFAULT NULL)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT CASE
    WHEN NOT c.active THEN 'inactive'
    WHEN c.expires_at IS NOT NULL AND c.expires_at <= now() THEN 'expired'
    WHEN p_trip IS NOT NULL AND c.trip_ids IS NOT NULL AND NOT (p_trip = ANY (c.trip_ids)) THEN 'trip'
    WHEN public.discount_code_uses(c.code, p_user, NULL) >= c.max_uses THEN 'used'
    WHEN c.once_per_person AND p_user IS NOT NULL AND public.discount_code_used_by(c.code, p_user, NULL) THEN 'used'
    ELSE 'ok'
  END
  FROM public.discount_codes c
  WHERE c.code = p_code
    AND c.waives_deposit;
$function$;

-- 4. Claiming a waiver --------------------------------------------------------
--
-- claim_discount_code's rules, under the same lock on the code row, for a
-- pending booking on one of the code's trips. Raises deposit_waiver_invalid or
-- deposit_waiver_used. A booking already holding this code keeps it.

CREATE OR REPLACE FUNCTION public.claim_deposit_waiver(p_code text, p_booking uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  c public.discount_codes%ROWTYPE;
  b public.bookings%ROWTYPE;
BEGIN
  SELECT * INTO c FROM public.discount_codes WHERE code = p_code FOR UPDATE;
  IF NOT FOUND OR NOT c.waives_deposit OR NOT c.active
     OR (c.expires_at IS NOT NULL AND c.expires_at <= now()) THEN
    RAISE EXCEPTION 'deposit_waiver_invalid';
  END IF;

  SELECT * INTO b FROM public.bookings WHERE id = p_booking;
  IF NOT FOUND OR b.status <> 'pending'
     OR (c.trip_ids IS NOT NULL AND NOT (b.trip_id = ANY (c.trip_ids))) THEN
    RAISE EXCEPTION 'deposit_waiver_invalid';
  END IF;

  IF EXISTS (SELECT 1 FROM public.discount_redemptions WHERE booking_id = p_booking AND code = c.code) THEN
    RETURN true;
  END IF;

  IF public.discount_code_uses(c.code, NULL, p_booking) >= c.max_uses
     OR (c.once_per_person AND public.discount_code_used_by(c.code, b.user_id, p_booking)) THEN
    RAISE EXCEPTION 'deposit_waiver_used';
  END IF;

  DELETE FROM public.discount_redemptions WHERE booking_id = p_booking AND kind = 'deposit_waiver';
  INSERT INTO public.discount_redemptions (code, booking_id, amount, kind)
  VALUES (c.code, p_booking, 0, 'deposit_waiver');
  RETURN true;
END;
$function$;

-- Service role only, like every other code function.
REVOKE ALL ON FUNCTION public.deposit_waiver_status(text, uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.claim_deposit_waiver(text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.deposit_waiver_status(text, uuid, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.claim_deposit_waiver(text, uuid) TO service_role;
