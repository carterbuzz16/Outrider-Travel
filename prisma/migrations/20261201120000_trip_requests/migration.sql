-- Custom trip requests from "Plan your trip" (1 December 2026), when custom
-- trips for fraternities, sororities, friend groups, formals, senior trips and
-- study-abroad weekends became a real offer beside the two clubs. One row per
-- request; the team works them in /admin/leads, moving each through
-- new -> contacted -> quoted -> booked (or lost).
--
-- Written only by app/(site)/plan/actions.ts through the service-role client,
-- and read and updated only by /admin/leads, the same shape as
-- ambassador_applications. Nothing reads it from the browser.
--
-- The option lists in the CHECKs repeat lib/trip-request.ts (GROUP_TYPES,
-- GROUP_SIZES, VIBES, BUDGETS, ROLES, CONTACT_METHODS, LEAD_STATUSES). The
-- server validates all of it first; these make the table refuse a malformed
-- value from any other writer too. Change one list, change the other.
--
--   source_path     the page the form was sent from: "/", "/plan",
--                   "/plan/sorority-trips", "/ideas/napa-valley"
--   trip_idea       the lib/trip-ideas.ts slug a "Plan this trip" link carried
--   referral_code   a live ambassador's code, from their ?ref= link (the
--                   outrider_ref cookie). Credit only: custom trips take no
--                   discount here.
--   src, utm_*, referrer
--                   the visit's first-touch campaign tags, as the waitlist
--                   keeps them (components/ui/useWaitlistSignup.ts)
--
-- Additive: a new table, nothing else touched. Guarded, so re-running it is a
-- no-op.

CREATE TABLE IF NOT EXISTS public.trip_requests (
  id                 UUID        NOT NULL DEFAULT gen_random_uuid(),
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT now(),

  status             TEXT        NOT NULL DEFAULT 'new',
  status_changed_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  admin_notes        TEXT,

  group_type         TEXT        NOT NULL,
  group_size         TEXT        NOT NULL,
  school             TEXT        NOT NULL,
  organization       TEXT,

  date_start         DATE,
  date_end           DATE,
  dates_flexible     BOOLEAN     NOT NULL DEFAULT false,
  destinations       TEXT,
  help_choose        BOOLEAN     NOT NULL DEFAULT false,
  vibes              TEXT[]      NOT NULL DEFAULT '{}',
  budget             TEXT        NOT NULL,

  name               TEXT        NOT NULL,
  email              TEXT        NOT NULL,
  phone              TEXT,
  role               TEXT        NOT NULL,
  contact_method     TEXT        NOT NULL,
  notes              TEXT,

  source_path        TEXT,
  trip_idea          TEXT,
  referral_code      TEXT,
  src                TEXT,
  utm_source         TEXT,
  utm_medium         TEXT,
  utm_campaign       TEXT,
  referrer           TEXT,

  CONSTRAINT trip_requests_pkey PRIMARY KEY (id),
  CONSTRAINT trip_requests_status
    CHECK (status IN ('new', 'contacted', 'quoted', 'booked', 'lost')),
  CONSTRAINT trip_requests_group_type
    CHECK (group_type IN ('fraternity', 'sorority', 'friends', 'formal', 'senior', 'study-abroad', 'other')),
  CONSTRAINT trip_requests_group_size
    CHECK (group_size IN ('4-9', '10-19', '20-49', '50-99', '100+')),
  CONSTRAINT trip_requests_vibes
    CHECK (vibes <@ ARRAY['ski', 'beach', 'city', 'golf', 'food-wine', 'formal-venue']::TEXT[]),
  CONSTRAINT trip_requests_budget
    CHECK (budget IN ('under-1000', '1000-2000', '2000-3500', '3500-plus', 'not-sure')),
  CONSTRAINT trip_requests_role
    CHECK (role IN ('organizer', 'social-chair', 'president', 'other')),
  CONSTRAINT trip_requests_contact_method
    CHECK (contact_method IN ('text', 'email', 'call')),
  -- A phone is needed to text or call; only an email-only request may omit it.
  CONSTRAINT trip_requests_phone_needed
    CHECK (phone IS NOT NULL OR contact_method = 'email'),
  CONSTRAINT trip_requests_phone_us
    CHECK (phone IS NULL OR phone ~ '^\+1[2-9][0-9]{2}[2-9][0-9]{6}$'),
  CONSTRAINT trip_requests_email_lower
    CHECK (email = lower(email) AND char_length(email) BETWEEN 3 AND 254),
  -- Dates or "flexible": a request always says something about when.
  CONSTRAINT trip_requests_when
    CHECK (date_start IS NOT NULL OR dates_flexible),
  CONSTRAINT trip_requests_date_order
    CHECK (date_end IS NULL OR date_start IS NULL OR date_end >= date_start),
  -- A place or "help me choose".
  CONSTRAINT trip_requests_where
    CHECK (destinations IS NOT NULL OR help_choose),
  CONSTRAINT trip_requests_field_lengths
    CHECK (
      char_length(name) BETWEEN 1 AND 120
      AND char_length(school) BETWEEN 1 AND 120
      AND (organization IS NULL OR char_length(organization) BETWEEN 1 AND 120)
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
