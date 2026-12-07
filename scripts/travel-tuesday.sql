-- Travel Tuesday, 1 December 2026. Run in the Supabase SQL editor (project gkdnpjzfrgutmnxnvech).
--
-- STEP 1, now: the deposit_waiver_codes migration (prisma/migrations/20261201150000_deposit_waiver_codes).
-- Safe for the site that is live now. The new code must not deploy before this has run.


ALTER TABLE public.discount_codes
  ADD COLUMN IF NOT EXISTS waives_deposit BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS trip_ids UUID[];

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

REVOKE ALL ON FUNCTION public.deposit_waiver_status(text, uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.claim_deposit_waiver(text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.deposit_waiver_status(text, uuid, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.claim_deposit_waiver(text, uuid) TO service_role;

-- STEP 2, now: test codes for the local sandbox, on the [seed] trips only. Deleted after testing
-- (scripts/travel-tuesday-cleanup.sql). They mirror the real codes on the seed trips, since the
-- sandbox never books a real trip.
insert into public.discount_codes (code, amount, max_uses, waives_deposit, trip_ids, expires_at, note) values
  ('ZZNODEPOSITTEST', 0, 1000, true,
   array['dea7df50-1edc-4a56-b0df-cdfc46b8f7b1', 'eaa61db1-6438-4b5b-be73-6ce9956e4c0b']::uuid[],
   timestamptz '2026-12-05 05:59:00+00', 'TEST ONLY: NODEPOSIT on the [seed] spring trips. Delete after testing.'),
  ('ZZNODEPOSITOLD', 0, 1000, true,
   array['dea7df50-1edc-4a56-b0df-cdfc46b8f7b1', 'eaa61db1-6438-4b5b-be73-6ce9956e4c0b']::uuid[],
   timestamptz '2026-12-01 06:00:00+00', 'TEST ONLY: an expired no-deposit code. Delete after testing.'),
  ('ZZAMBTEST', 0, 1000, false, null, null, 'TEST ONLY: a $0 ambassador code. Delete after testing.')
on conflict (code) do nothing;
insert into public.discount_codes (code, amount, max_uses, tier_id, tier_name, expires_at, note) values
  ('ZZTRAVELTUESDAYTEST', 400, 1000, '378934c8-b414-4c1b-9517-fda7ba17758c', 'BASE',
   timestamptz '2026-12-05 05:59:00+00', 'TEST ONLY: TRAVELTUESDAY on the [seed] January BASE tier. Delete after testing.')
on conflict (code) do nothing;
