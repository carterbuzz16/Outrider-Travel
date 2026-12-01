This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Custom trips and leads

"Plan your trip" (`/plan`) is the main lead source. A request goes through
`app/(site)/plan/actions.ts` into the `trip_requests` table, which is worked in
`/admin/leads`, and an email goes to bookings@ (or `LEADS_NOTIFY_TO`). The form
rules are `lib/trip-request.ts`. Use-case pages come from `lib/use-cases.ts`,
trip ideas from `lib/trip-ideas.ts`, and shared custom-trip facts from
`lib/custom-trips.ts`. Add an entry to a list and the page, the sitemap,
`llms.txt` and the structured data follow.

[docs/lead-engine.md](docs/lead-engine.md) covers how a lead flows, how to add a
trip idea or a use-case page, what is still to supply (run
`grep -rn "TODO(carter)" lib app components`), and the manual test plan.
