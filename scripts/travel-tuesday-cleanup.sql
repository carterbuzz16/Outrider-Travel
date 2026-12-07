-- Removes the Travel Tuesday test codes (scripts/travel-tuesday.sql step 2) once local testing is done.
-- No test booking was kept: the database checks ran inside a transaction that rolled back.
-- If a signed-in sandbox test is run later, delete its [seed] bookings first (their redemptions cascade).
delete from public.discount_redemptions where code in ('ZZNODEPOSITTEST', 'ZZNODEPOSITOLD', 'ZZAMBTEST', 'ZZTRAVELTUESDAYTEST');
delete from public.discount_codes where code in ('ZZNODEPOSITTEST', 'ZZNODEPOSITOLD', 'ZZAMBTEST', 'ZZTRAVELTUESDAYTEST');
