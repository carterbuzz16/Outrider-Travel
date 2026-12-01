# The lead engine: custom trips, trip ideas and AI search

Built 1 December 2026 on branch `lead-engine`, when custom trips for fraternities,
sororities, formals, senior trips, study-abroad weekends and friend groups became a
real offer beside the two clubs.

## How a lead flows

1. **A visitor starts a request** in one of four places:
   - `/plan`
   - step one on the home page, which opens `/plan` on step two
   - a use-case page (`/plan/sorority-trips` and the rest), which pre-fills the group type
   - a trip idea's "Plan this trip" (`/ideas/<slug>`), which pre-fills the place and what the group is into

   Every link into the form is built with `planHref()` in `lib/trip-request.ts`.
2. **The form** (`app/(site)/plan/PlanForm.tsx`) asks in three steps:
   - the group
   - the trip
   - how to reach them

   The rules live in `validateTripRequest()` in `lib/trip-request.ts`. The browser and the server use the same function.
3. **The server action** (`app/(site)/plan/actions.ts`) handles the submission in this order:
   - Validates the answers again.
   - Drops anything that filled the hidden trap field (`lib/honeypot.ts`).
   - Applies three rate limits, all failing closed:
     - 10 per IP per 10 minutes
     - 30 per IP per day
     - 300 per day site-wide
   - Credits a live ambassador code from the `outrider_ref` cookie. That cookie is set by any `?ref=` link; on `/plan` and `/ideas`, the $400 codes count too.
   - Records which page the request came from, the trip idea, and the visit's first-touch UTM tags.
4. **Two records**, either one enough:
   - **The table:** a row in `trip_requests`. RLS is on, nothing reads it from the browser, and it's worked in `/admin/leads`.
   - **The email:** sent to `bookings@outrider.travel`, which reaches Carter.
     - Reply goes straight to the requester.
     - The phone number is in the email.
     - `LEADS_NOTIFY_TO` overrides the inbox per environment. Local dev uses `.env.development.local` to send to Resend's test inbox.
   - **If the table write fails:** the email carries everything and starts with NOT SAVED.
   - **If both fail:** the visitor is asked to try again.
5. **The visitor sees** "We have your trip", the reply-time promise (`CONTACT.responseTime`), and what happens next. That's the written steps of `PLANNING_STEPS` in `lib/custom-trips.ts`.
6. **Working leads:** `/admin/leads` lists requests newest first.
   - Filter by status: new, contacted, quoted, booked, lost.
   - Change the status and keep notes on each request. The "since" clock restarts only when the status actually changes.
   - Download everything as CSV.

**SMS alerts** aren't built. To get a text for each lead, add Twilio (or similar) in `notifyTeam()`. US business texting needs carrier registration first (A2P 10DLC), which takes days. The free alternative: in iPhone Mail, make the alert sender a VIP so each lead pushes immediately.

## How to add a trip idea

Add an entry to `TRIP_IDEAS` in `lib/trip-ideas.ts`.

- **The slug is the URL** (`/ideas/<slug>`). Keep it stable once it's live.
- **Set `fromPrice` and `image` to `null`** until you have them, with a `// TODO(carter):` note.
- **Images** must be ones Outrider may use. Record them in `public/images/people/CREDITS.md`.
- **Nothing else needs touching:**
  - the `/ideas` page and the idea's own page
  - the sitemap and `llms-full.txt`
  - the structured data
  - "Plan this trip"

  All of these read that list.
- **Run `npm test`.** `tests/custom-trip-content.test.ts` checks:
  - the slug
  - the vibes and group types
  - that the copy has no middots, exclamation points or banned words

## How to add a use-case page

Add an entry to `USE_CASES` in `lib/use-cases.ts`:

- `slug` (the URL, `/plan/<slug>`)
- `groupType` (what the form pre-fills)
- `title` and `description` (unique; description under 160 characters)
- `h1`
- `answer`: one sentence that names Outrider and answers the page's question on its own. Assistants quote this sentence.
- `whoFor`, `tripKinds`, `faqs` and `ideas`

The page, the sitemap, `llms.txt`, its Service, FAQPage and breadcrumb markup, and the list on `/plan` all follow from it.

## Placeholder copy

Facts only the team can supply are `null`, with a `// TODO(carter):` comment beside them.

- **On localhost and Vercel previews:** they show as dashed TODO markers.
- **On the live site:** they render nothing, and unanswered FAQ questions are left out of the page and its markup (`lib/todo.ts`).

To list everything still open:

```bash
grep -rn "TODO(carter)" lib app components
```

## AI search

- **`robots.txt`** (`app/robots.ts`, lists in `lib/crawlers.ts`):
  - It names each AI search and answer engine. The names were checked against each provider's own docs on 1 Dec 2026, and the sources are listed in the file.
  - The private paths are repeated in that named group, because a named bot ignores the `*` group.
- **`/llms.txt` and `/llms-full.txt`** are built from the same content the pages render (`lib/llms.ts`), with the club dates and prices read live.
  - Google says Search doesn't use llms.txt.
  - The other providers haven't said whether they read it.
- **The work that matters** is server-rendered pages that open with a direct answer, plus their JSON-LD:
  - TravelAgency
  - TouristTrip with its Offer on `/telluride`, `/spring-break` and every idea
  - Service on the `/plan` pages
  - FAQPage
  - BreadcrumbList
  - ItemList on `/ideas`

## What Carter needs to supply

### Before this goes live

- [ ] **Run the SQL.** Paste `prisma/migrations/20261201120000_trip_requests/migration.sql` into the Supabase SQL editor. Until then every request reaches bookings@ marked NOT SAVED, and `/admin/leads` says the table is missing.
- [ ] **Privacy policy: add a section on trip requests.** It currently describes each form by name (account, booking, messages, waitlist, the $100 code), but not this one. Trip requests store:
  - name, email and phone
  - school and chapter
  - dates, places and budget
  - the page the request came from and campaign tags
  - the ambassador code

  This is legal text: Carter or counsel writes it, and `lib/legal.ts` gets a new version. Ambassador applications aren't described there either.
- [ ] **Terms for custom trips.** The Terms cover the club trips. Before taking money for a custom trip, ask counsel what it needs: its own terms, the waiver, and anything selling custom travel requires that the clubs didn't, such as seller-of-travel registration in some states.

### Copy and facts

- [ ] **LinkedIn company page URL:** goes in `CONTACT.linkedin`, `lib/site-content.ts`. It then joins the Organization markup and llms.txt.
- [ ] **Custom trips** (`lib/custom-trips.ts`):
  - how a custom trip is booked and paid for
  - whether someone from Outrider is on the trip
  - what a custom trip includes as standard
  - how custom trips are priced
  - planning fee
  - deposit
  - installments
  - travel insurance
  - how far ahead to plan
- [ ] **Use-case questions** (`lib/use-cases.ts`):
  - does each member pay their own share (fraternity)
  - what Outrider arranges for the formal night, and lead time for a formal
  - can a parent pay a traveler's share (senior trips)
- [ ] **Trip ideas** (`lib/trip-ideas.ts`):
  - a from-price for all nine, or leave them priceless
  - photos for Napa, Nashville, Charleston, Scottsdale, New Orleans and Lisbon
- [ ] **Read and confirm the after-submit wording:** "We have your trip", the reply-time line, and the next steps.

### Decisions

- [ ] **Ambassadors and custom trips:** what an ambassador earns when a custom trip they referred books. Today the code is recorded on the lead, but the ambassador dashboard doesn't show leads.
- [ ] **SMS alerts:** Twilio (carrier registration) or the iPhone VIP route.

### After deploy

- [ ] **Google Search Console:** submit `https://www.outrider.travel/sitemap.xml` and run the Rich Results Test on `/plan/sorority-trips`, `/spring-break` and `/faq`.
- [ ] **Bing Webmaster Tools:** add the site. Bing's index feeds Copilot and is used by other assistants.

## Manual test plan

Run it on a Vercel preview of this branch, or on localhost. Use test names and `@resend.dev` or `carterbusby1+N@gmail.com` addresses, never a real student's.

### The form

1. **Empty step 1.** `/plan` → Continue. All three errors show and focus lands on "What kind of group?".
2. **Step 2.** Pick a group and size, type a school, press Enter. Step 2 opens at its heading, not scrolled to the bottom on a phone.
3. **Dates.** On step 2, Continue with no dates and "flexible" unticked: the dates error shows. Then:
   - a past date: refused
   - an end date before the start date: refused
   - "Our dates are flexible": passes
4. **Where.** Leave "Where" empty: error. Tick "Help us choose": passes.
5. **Phone.** On step 3, pick Text and leave phone empty: "Add a phone number". Pick Email: phone turns optional.
6. **Back.** Back and Continue keep every answer.
7. **Pre-fill links:**
   - `/plan?type=sorority&size=20-49&school=Auburn` opens on step 2.
   - `/plan?idea=nashville-weekend` fills "Nashville, Tennessee", City and Formal venue, and shows "Starting from Nashville weekend".
   - `/plan?type=cult&size=3` pre-fills nothing.
8. **Home step 1.** On the home page, answer step one and press Continue. `/plan` opens on step 2, and the request is later recorded as sent from `/`.
9. **Without JavaScript.** With scripts off, the home form still goes to `/plan`.

### Saving and notifications

10. **With the table in place:** submit. The confirmation shows. A row appears in `/admin/leads` as New. An email arrives with the subject `Outrider: trip request from …`, and Reply goes to the requester.
11. **Fallback:** temporarily point a preview's Supabase at a project without the table, or test before the SQL runs. The email starts with NOT SAVED, and the visitor still sees the confirmation.
12. **Admin:** in `/admin/leads`, change a status and save. The badge, the "since" time and the filter counts update. Add notes and save. Download the CSV.

### Referrals

13. **Credit:** open `/plan?ref=<a live $0 ambassador code>`, then submit. The row's Ambassador shows the code, and so does the email.
14. **Non-ambassador codes:** `/plan?ref=CHPTR` (a discount code, not an ambassador's) sets no cookie and gives no credit.
15. **Telluride unchanged:** `/telluride?ref=<a $400 code>` still sets no cookie. Its checkout and codes behave as before.

### Spam

16. **Trap field:** fill the hidden `website` field (DevTools) and submit. It "succeeds", but no row and no email.
17. **Rate limit:** an eleventh submission from one IP inside 10 minutes gets "Something went wrong. Try again in a moment."

### SEO and AI search

18. **Crawler files:** `/robots.txt` lists the AI agents with the same Disallow lines as `*`. `/llms.txt` and `/llms-full.txt` load as plain text, with live club dates and prices.
19. **Sitemap:** `/sitemap.xml` lists `/plan`, `/plan/how-it-works`, the six use-case pages, `/ideas` and every idea.
20. **Rich Results Test** on the preview URL for `/plan/sorority-trips` (Service, FAQPage, BreadcrumbList), `/spring-break` (TouristTrip) and `/ideas` (ItemList).
21. **Placeholders:** on the preview, TODO markers show on `/plan/formals` and `/faq#custom-trips`. On production, none do, and Formals has no FAQ markup until its answers are written.

Automated: `npm test` covers the form rules, pre-fill links, the CHECK lists against the migration, the team email, referral links on `/plan` and `/ideas`, robots, llms.txt, and the content rules.
