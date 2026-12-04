-- Custom trip requests from "Plan your trip" (/plan). Custom trips for
-- fraternities, sororities, friend groups, formals, senior trips and
-- study-abroad weekends became a real offer on 1 December 2026; on 4 December
-- the form became one short screen built for Instagram traffic on a phone, so
-- Carter can text or call within the hour. One row per request; Carter works
-- them in /admin/leads, moving each through new -> contacted -> booked (or
-- dead).
--
-- Not yet run anywhere as of 4 December 2026, so this is the whole table, not
-- an ALTER. Paste it into the Supabase SQL editor once, before the branch
-- deploys.
--
-- Written only by app/(site)/plan/actions.ts through the service-role client,
-- and read and updated only by /admin/leads, the same shape as
-- ambassador_applications. Nothing reads it from the browser.
--
-- The option lists in the CHECKs repeat lib/trip-request.ts (GROUP_SIZES,
-- LEAD_STATUSES). The server validates all of it first; these make the table
-- refuse a malformed value from any other writer too. Change one list, change
-- the other.
--
--   name, phone, email  required: phone as E.164 (+1XXXXXXXXXX for the US)
--   organization        school and chapter, a club or a company, as typed
--   group_size          one of the ranges, or null when skipped
--   dates               rough dates as typed ("spring break 2027")
--   destinations        a place, a few, or "not sure", as typed
--   source_path         the page the visitor clicked through from: "/plan",
--                       "/", "/plan/sorority-trips"
--   trip_idea           the lib/trip-ideas.ts slug a "Plan this trip" link carried
--   referral_code       a live ambassador's code, from their ?ref= link (the
--                       outrider_ref cookie). Credit only: custom trips take no
--                       discount here.
--   src, utm_*, fbclid, referrer
--                       the visit's first-touch campaign tags: the team's own
--                       ?src=, the utm tags (Instagram's bio link adds
--                       utm_source=ig, utm_medium=social,
--                       utm_content=link_in_bio), Meta's click id, and the
--                       referring site's host name only
--
-- Guarded, so re-running it is a no-op.

CREATE TABLE IF NOT EXISTS public.trip_requests (
  id                 UUID        NOT NULL DEFAULT gen_random_uuid(),
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT now(),

  status             TEXT        NOT NULL DEFAULT 'new',
  status_changed_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  admin_notes        TEXT,

  name               TEXT        NOT NULL,
  phone              TEXT        NOT NULL,
  email              TEXT        NOT NULL,
  organization       TEXT,
  group_size         TEXT,
  dates              TEXT,
  destinations       TEXT,
  notes              TEXT,

  source_path        TEXT,
  trip_idea          TEXT,
  referral_code      TEXT,
  src                TEXT,
  utm_source         TEXT,
  utm_medium         TEXT,
  utm_campaign       TEXT,
  utm_content        TEXT,
  utm_term           TEXT,
  fbclid             TEXT,
  referrer           TEXT,

  CONSTRAINT trip_requests_pkey PRIMARY KEY (id),
  CONSTRAINT trip_requests_status
    CHECK (status IN ('new', 'contacted', 'booked', 'dead')),
  CONSTRAINT trip_requests_group_size
    CHECK (group_size IS NULL OR group_size IN ('4-9', '10-19', '20-49', '50-99', '100+')),
  CONSTRAINT trip_requests_phone_e164
    CHECK (phone ~ '^\+[1-9][0-9]{7,14}$'),
  CONSTRAINT trip_requests_email_lower
    CHECK (email = lower(email) AND char_length(email) BETWEEN 3 AND 254),
  CONSTRAINT trip_requests_field_lengths
    CHECK (
      char_length(name) BETWEEN 1 AND 120
      AND (organization IS NULL OR char_length(organization) BETWEEN 1 AND 120)
      AND (dates IS NULL OR char_length(dates) BETWEEN 1 AND 120)
      AND (destinations IS NULL OR char_length(destinations) BETWEEN 1 AND 200)
      AND (notes IS NULL OR char_length(notes) <= 1000)
      AND (admin_notes IS NULL OR char_length(admin_notes) <= 4000)
      AND (source_path IS NULL OR char_length(source_path) <= 200)
      AND (trip_idea IS NULL OR char_length(trip_idea) <= 60)
      AND (referral_code IS NULL OR referral_code ~ '^[A-Z0-9]{1,32}$')
      AND (src IS NULL OR char_length(src) <= 40)
      AND (utm_source IS NULL OR char_length(utm_source) <= 80)
      AND (utm_medium IS NULL OR char_length(utm_medium) <= 80)
      AND (utm_campaign IS NULL OR char_length(utm_campaign) <= 80)
      AND (utm_content IS NULL OR char_length(utm_content) <= 80)
      AND (utm_term IS NULL OR char_length(utm_term) <= 80)
      AND (fbclid IS NULL OR char_length(fbclid) <= 255)
      AND (referrer IS NULL OR char_length(referrer) <= 80)
    )
);

-- The admin list reads newest first, usually filtered to one status.
CREATE INDEX IF NOT EXISTS trip_requests_created_at_idx ON public.trip_requests (created_at DESC);
CREATE INDEX IF NOT EXISTS trip_requests_status_created_at_idx ON public.trip_requests (status, created_at DESC);
-- "Which leads did this ambassador send?"
CREATE INDEX IF NOT EXISTS trip_requests_referral_code_idx ON public.trip_requests (referral_code)
  WHERE referral_code IS NOT NULL;

-- RLS on with no policies, and no table grants for the API roles either: the
-- table holds names, emails and phone numbers, and it should take two
-- mistakes, not one, to expose them. The service role keeps everything.
ALTER TABLE public.trip_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.trip_requests FROM anon, authenticated;
