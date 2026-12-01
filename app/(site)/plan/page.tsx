import type { Metadata } from "next";
import Link from "next/link";
import { BreadcrumbSchema, ServiceSchema } from "@/components/ui";
import { pageMetadata } from "@/lib/metadata";
import { CONTACT, PLAN } from "@/lib/site-content";
import { getAppUrl } from "@/lib/site-url";
import { tripIdeaBySlug } from "@/lib/trip-ideas";
import { parsePlanPrefill, prefillCompletesStepOne, VIBES, type TripRequestInput } from "@/lib/trip-request";
import PlanForm from "./PlanForm";

export const metadata: Metadata = pageMetadata({
  title: "Plan a group trip",
  path: "/plan",
  description:
    "Custom trips for fraternities, sororities, formals, senior trips and friend groups of 4 or more. Tell Outrider about your group. We reply within a day.",
});

/*
 * "Plan your trip" (1 December 2026), the site's main lead source: the custom
 * trip request, with how it works beside it. Rendered per request because a
 * link can pre-fill it (?type=, ?size=, ?school=, ?idea=; parsePlanPrefill),
 * and the form must open with those answers already chosen rather than flash
 * empty first. Everything a crawler needs (the heading, the answer, the steps)
 * is in that server HTML; the canonical stays /plan whatever the query.
 *
 * Built on paper like /contact: a form page, no photograph, no hero.
 */
export default async function PlanPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const prefill = parsePlanPrefill(await searchParams);
  const idea = tripIdeaBySlug(prefill.idea) ?? null;

  // An idea brings its place and what it is for; a link's own vibe= wins
  // nothing away from it, the two are merged.
  const vibes = [...new Set([...(prefill.vibes ?? []), ...(idea?.vibes ?? [])])];
  const initial: Partial<TripRequestInput> = {
    ...(prefill.groupType && { groupType: prefill.groupType }),
    ...(prefill.groupSize && { groupSize: prefill.groupSize }),
    ...(prefill.school && { school: prefill.school }),
    ...(idea && { destinations: idea.destination }),
    ...(vibes.length > 0 && { vibes: VIBES.map((v) => v.value).filter((v) => vibes.includes(v)) }),
  };

  const siteUrl = getAppUrl();

  return (
    <main className="scheme-light scheme-paint">
      <BreadcrumbSchema siteUrl={siteUrl} trail={[{ name: "Plan your trip", path: "/plan" }]} />
      <ServiceSchema
        siteUrl={siteUrl}
        path="/plan"
        name="Custom group trips"
        description={PLAN.answer}
        audience="College students: fraternities, sororities and friend groups"
      />

      <header className="shell pb-12 pt-32 md:pb-16 md:pt-40">
        <p className="t-rule-label m-0">{PLAN.label}</p>
        <h1 className="t-display mt-6 max-w-[12ch] text-[--text]">{PLAN.headline}</h1>
        <p className="t-lede m-0 mt-8 max-w-measure text-[--text]">{PLAN.answer}</p>
        <p className="t-lede m-0 mt-4 max-w-measure text-[--text-secondary]">
          {PLAN.lede} {CONTACT.responseTime}
        </p>
      </header>

      <section className="shell pb-24 md:pb-32" aria-label="Your trip request">
        <div className="grid gap-16 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] md:gap-20">
          {/* Not wrapped in Reveal: it is above the fold on a desktop, and a
              .reveal sits at opacity 0 until hydration. */}
          <div id="form" className="scroll-mt-28">
            <PlanForm
              initial={initial}
              initialStep={prefillCompletesStepOne(prefill) ? 1 : 0}
              idea={idea && { slug: idea.slug, name: idea.name }}
              sourcePath="/plan"
              responseTime={CONTACT.responseTime}
            />
          </div>

          <aside className="flex flex-col gap-10" aria-labelledby="how-heading">
            <div>
              <h2 id="how-heading" className="t-heading m-0 text-[--text]">
                How it works
              </h2>
              <ol className="m-0 mt-6 flex list-none flex-col gap-6 p-0">
                {PLAN.steps.map((step, index) => (
                  <li key={step.title} className="flex gap-5">
                    <span
                      aria-hidden="true"
                      className="font-display text-display-s font-medium tabular-nums tracking-title text-[--text-muted]"
                    >
                      {index + 1}
                    </span>
                    <span>
                      <span className="block font-display text-lede font-medium text-[--text]">{step.title}</span>
                      <span className="mt-1 block font-body text-body text-[--text-secondary]">{step.body}</span>
                    </span>
                  </li>
                ))}
              </ol>
              <Link
                href="/plan/how-it-works"
                className="t-label mt-8 inline-flex items-center gap-2 text-[--text] underline decoration-1 underline-offset-[6px] transition-colors duration-fast hover:text-[--accent]"
              >
                How planning works <span aria-hidden="true">&rarr;</span>
              </Link>
            </div>

            <p className="m-0 font-body text-body text-[--text-secondary]">
              {PLAN.clubsNote}{" "}
              <Link href="/trips" className="text-[--text] underline decoration-1 underline-offset-4 hover:text-[--accent]">
                See the club trips
              </Link>
              .
            </p>
          </aside>
        </div>
      </section>
    </main>
  );
}
