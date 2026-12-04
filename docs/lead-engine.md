# The lead engine: custom trips, trip ideas and AI search

Built 1 December 2026 on branch `lead-engine`, when custom trips for fraternities,
sororities, formals, senior trips, study-abroad weekends and friend groups became a
real offer beside the two clubs.

## How a lead flows

Since 4 December 2026 the form is one short screen, built for someone who taps through
from Instagram on a phone, so Carter can text or call within the hour.

1. **A visitor opens `/plan`** from:
   - Instagram (the bio link, a story link, an ad), usually straight to `/plan`
   - the home page's Plan your trip button (`?from=/`)
   - a use-case page (`/plan/sorority-trips` and the rest, `?from=/plan/<slug>`)
   - a trip idea's "Plan this trip" (`?idea=<slug>`), which fills in "Where to?"

   Every link into the form is built with `planHref()` in `lib/trip-request.ts`.
2. **The form** (`app/(site)/plan/PlanForm.tsx`) asks, on one screen:
   - Where to? When? (free text, rough is fine), How many of you? (one tap), Your group
     (school and chapter, a club or a company). All optional.
   - Name, phone and email. Required. Phone takes any US number however it's typed,
     or a number with + and a country code.
   - Anything else? Optional.

   No account, no steps, no date pickers. The rules live in `validateTripRequest()`;
   the browser and the server use the same function. Send stays disabled until the
   page has hydrated, and the form is POST, so a name and number never end up in a URL.
3. **The server action** (`app/(site)/plan/actions.ts`) handles the submission in this order:
   - Validates the answers again.
   - Drops anything that filled the hidden trap field (`lib/honeypot.ts`).
   - Applies three rate limits, all failing closed:
     - 10 per IP per 10 minutes
     - 30 per IP per day
     - 300 per day site-wide
   - Credits a live ambassador code from the `outrider_ref` cookie. That cookie is set by any `?ref=` link; on `/plan` and `/ideas`, the $400 codes count too.
   - Records where the visitor came from: the page they clicked through from, the trip idea, and the visit's first-touch tags (`?src=`, `utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, `utm_term`, Meta's `fbclid`, and the referring site's host name). Instagram's bio link adds `utm_source=ig&utm_medium=social&utm_content=link_in_bio` by itself.
4. **Two records**, either one enough:
   - **The table:** a row in `trip_requests`. RLS is on, nothing reads it from the browser, and it's worked in `/admin/leads`.
   - **The alert email:** sent at once to `bookings@outrider.travel`, which reaches Carter.
     - Subject: `New lead: Name, group, size (Instagram)`; the preview shows the number, where and when.
     - The first things in it are two big buttons: **Text** (opens Messages on the number with a first line written, `textOpener()` in `lib/email/trip-request.ts`) and **Call**.
     - Reply goes straight to the requester by email.
     - "Open in leads" jumps to the lead in `/admin/leads`.
     - `LEADS_NOTIFY_TO` overrides the inbox per environment. Local dev uses `.env.development.local` to send to Resend's test inbox.
   - **If the table write fails:** the email carries everything and starts with NOT SAVED.
   - **If both fail:** the visitor is asked to try again.
5. **The visitor sees** "We have your trip", the reply-time promise (`CONTACT.responseTime`), "Expect a text from us at" their number, and what happens next (`PLANNING_STEPS` in `lib/custom-trips.ts`).
6. **Working leads:** `/admin/leads` lists requests newest first.
   - Each card opens with Text, Call and Email, and a new lead says how long it has waited.
   - Filter by status: new, contacted, booked, dead.
   - Change the status and keep notes on each request. The "since" clock restarts only when the status actually changes.
   - Download everything as CSV.

**SMS alerts** aren't built: no texting service is set up, and adding one is a paid
service Carter hasn't chosen. Twilio (or similar) would go in `notifyTeam()`, and US
business texting needs carrier registration first (A2P 10DLC), which takes days. The
free route: make the alert's sender a VIP in iPhone Mail (or turn on notifications for
the bookings@ inbox in the Gmail app), so each lead pushes to his lock screen at once.

## How to add a trip idea

Add an entry to `TRIP_IDEAS` in `lib/trip-ideas.ts`.

- **The slug is the URL** (`/ideas/<slug>`). Keep it stable once it's live.
- **Photographs:** a full-width `image` of the place (it opens the page with the name set on it, and is the card's photo) and two or three in `gallery`. Only photographs Outrider may use: put them in `public/images/ideas` and credit each in its `CREDITS.md`. Give every photo real alt text, and a `position` on `image` if a wide screen crops the subject out.
- **The plan:** `itinerary` is the trip day by day, each with a `title` and what happens. Name real public places (a ski area, a street, a landmark, a park), never a hotel, restaurant or company: that would read as a partnership. Keep drive times rounded and checkable.
- **Set `fromPrice` to `null`** until Carter gives one, with a `// TODO(carter):` note. The live site then shows no price at all.
- **Nothing else needs touching:**
  - the `/ideas` page and the idea's own page
  - the sitemap and `llms-full.txt`
  - the structured data
  - "Plan this trip"

  All of these read that list.
- **Run `npm test`.** `tests/custom-trip-content.test.ts` checks:
  - the slug
  - that every photo file exists and has alt text, and that the plan has at least three days
  - the vibes and group types
  - that the copy has no middots, exclamation points or banned words

## How to add a use-case page

Add an entry to `USE_CASES` in `lib/use-cases.ts`:

- `slug` (the URL, `/plan/<slug>`)
- `groupType` (what the form pre-fills)
- `title` and `description` (unique; description under 160 characters)
- `h1`
- `answer`: one sentence that names Outrider and answers the page's question on its own. Assistants quote this sentence.
- `tripKinds` (listed in `llms-full.txt` only), `faqs` and `ideas`. No "who it's for" paragraphs: Carter cut those blocks on 4 Dec 2026.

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
  - name, email and phone (and that the team texts or calls them about the trip)
  - their group (school, chapter, club or company), group size, rough dates and places
  - anything else they write
  - the page the request came from, the campaign tags, Meta's click id (`fbclid`) and the referring site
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
  - a from-price for all nine, or leave them priceless (photos and day-by-day plans are done, 4 Dec 2026)
- [ ] **Read and confirm the after-submit wording:** "We have your trip", the reply-time line ("We reply within a day." is the site-wide promise; say if it should be "within the hour" on this page), and the next steps.
- [ ] **The text opener** (`textOpener()` in `lib/email/trip-request.ts`): the first line Messages opens with when he taps Text. A starting point; change it to how he'd say it.

### Decisions

- [ ] **Ambassadors and custom trips:** what an ambassador earns when a custom trip they referred books. Today the code is recorded on the lead, but the ambassador dashboard doesn't show leads.
- [ ] **SMS alerts:** Twilio (carrier registration) or the iPhone VIP route.

### After deploy

- [ ] **Google Search Console:** submit `https://www.outrider.travel/sitemap.xml` and run the Rich Results Test on `/plan/sorority-trips`, `/spring-break` and `/faq`.
- [ ] **Bing Webmaster Tools:** add the site. Bing's index feeds Copilot and is used by other assistants.

## Manual test plan

Run it on a Vercel preview of this branch, or on localhost. Use test names and `@resend.dev` or `carterbusby1+N@gmail.com` addresses, never a real student's.

### The form

1. **Empty Send.** `/plan` on a phone → Send. Name, phone and email show errors and focus lands on "Your name". Nothing else is required.
2. **Phone.** `205 555 0123`, `(205) 555-0123` and `+44 20 7946 0958` pass. `555-0123` and `12345` are refused.
3. **Free text.** `<b>` in Where, When or Your group is refused.
4. **Pre-fill links:**
   - `/plan?idea=nashville-weekend` fills "Nashville, Tennessee" and shows "Starting from Nashville weekend".
   - `/plan?from=/plan/sorority-trips` records `/plan/sorority-trips` as Sent from.
   - `/plan?idea=../x&from=https://x.test` pre-fills nothing.
5. **Home.** The home page's Plan your trip button opens `/plan?from=%2F`, and the request is recorded as sent from `/`.
6. **Instagram.** Open `/plan?utm_source=ig&utm_medium=social&utm_content=link_in_bio&fbclid=test123456` and submit: the email's subject ends "(Instagram)" and Came in on lists the tags.

### Saving and notifications

7. **With the table in place:** submit. The confirmation shows the number back. A row appears in `/admin/leads` as New, "Waiting 0 min". An email arrives with the subject `New lead: …`, Text opens Messages with the opener, Call opens the dialer, and Reply goes to the requester.
8. **Fallback:** before the SQL runs, submit. The email's subject and body start with NOT SAVED, and the visitor still sees the confirmation.
9. **Admin:** in `/admin/leads`, change a status to Contacted and save. The badge, the "since" time and the filter counts update. Add notes and save. Download the CSV.

### Referrals

10. **Credit:** open `/plan?ref=<a live $0 ambassador code>`, then submit. The row's Ambassador shows the code, and so does the email.
11. **Non-ambassador codes:** `/plan?ref=CHPTR` (a discount code, not an ambassador's) sets no cookie and gives no credit.
12. **Telluride unchanged:** `/telluride?ref=<a $400 code>` still sets no cookie. Its checkout and codes behave as before.

### Spam

13. **Trap field:** fill the hidden `website` field (DevTools) and submit. It "succeeds", but no row and no email.
14. **Rate limit:** an eleventh submission from one IP inside 10 minutes gets "Something went wrong. Try again in a moment."

### SEO and AI search

15. **Crawler files:** `/robots.txt` lists the AI agents with the same Disallow lines as `*`. `/llms.txt` and `/llms-full.txt` load as plain text, with live club dates and prices.
16. **Sitemap:** `/sitemap.xml` lists `/plan`, `/plan/how-it-works`, the six use-case pages, `/ideas` and every idea.
17. **Rich Results Test** on the preview URL for `/plan/sorority-trips` (Service, FAQPage, BreadcrumbList), `/spring-break` (TouristTrip) and `/ideas` (ItemList).
18. **Placeholders:** on the preview, TODO markers show on `/plan/formals` and `/faq#custom-trips`. On production, none do, and Formals has no FAQ markup until its answers are written.

Automated: `npm test` covers the form rules, pre-fill links, the CHECK lists against the migration, the team email, referral links on `/plan` and `/ideas`, robots, llms.txt, and the content rules.
