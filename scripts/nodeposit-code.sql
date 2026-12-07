-- NODEPOSIT (Travel Tuesday, 1 December 2026). Run AFTER the code is deployed: before it,
-- the live site would read a $0 code as an ambassador's. Needs scripts/travel-tuesday.sql step 1.
--
-- No deposit on both spring break weeks, price unchanged, the balance on January 8, 2027.
-- Through 11:59 PM Central, Friday December 4, 2026. See lib/deposit-waiver.ts.
insert into public.discount_codes (code, amount, max_uses, waives_deposit, trip_ids, expires_at, note)
values (
  'NODEPOSIT', 0, 1000, true,
  array['7456345a-5b8b-4676-9c0e-8dec9271b9df', '013f4ffb-d75f-4d82-825f-778dda07fa0f']::uuid[],
  timestamptz '2026-12-05 05:59:00+00',
  'Travel Tuesday: no deposit on spring break (both weeks); price unchanged, balance Jan 8 2027. Through 11:59 PM Central, Fri Dec 4 2026. Made at Carter''s request 1 Dec 2026. 1000 uses is no real cap.'
)
on conflict (code) do nothing;

-- Uses so far (confirmed bookings):
-- select count(*) from discount_redemptions r join bookings b on b.id = r.booking_id
-- where r.code = 'NODEPOSIT' and r.kind = 'deposit_waiver' and b.status in ('deposit_paid', 'paid_in_full');
