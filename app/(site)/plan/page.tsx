import type { Metadata } from "next";
import Link from "next/link";
import { BreadcrumbSchema, FaqSchema, ServiceSchema } from "@/components/ui";
import { CUSTOM_TRIP_FAQ, PLANNING_STEPS } from "@/lib/custom-trips";
import { pageMetadata } from "@/lib/metadata";
import { CONTACT, PLAN } from "@/lib/site-content";
import { getAppUrl } from "@/lib/site-url";
import { tripIdeaBySlug } from "@/lib/trip-ideas";
import { parsePlanPrefill, type TripRequestInput } from "@/lib/trip-request";
import { USE_CASES } from "@/lib/use-cases";
import { QuestionList, answered } from "./how-it-works/parts";
import PlanForm from "./PlanForm";

export const metadata: Metadata = pageMetadata({
  title: "Plan a group trip",
  path: "/plan",
  description:
    "Custom trips for fraternities, sororities, formals, senior trips and friend groups of 4 or more. Tell Outrider about your group. We reply within a day.",
});

/*
 * "Plan your trip" (1 December 2026), the site's main lead source: the custom
 * trip request, with how it works beside it. Since 4 December it is built for
 * the visitor who taps through from Instagram on a phone: a short header and
 * then the form, one screen and one Send (PlanForm).
 *
 * Rendered per request because a link can pre-fill it (?idea=, ?from=;
 * parsePlanPrefill), and the form must open with those answers already in
 * rather than flash empty first. Everything a crawler needs (the heading, the
 * answer, the steps) is in that server HTML; the canonical stays /plan
 * whatever the query.
 *
 * Built on paper like /contact: a form page, no photograph, no hero.
 */
export default async function PlanPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const prefill = parsePlanPrefill(params);
  const idea = tripIdeaBySlug(prefill.idea) ?? null;
  // Where the visitor clicked through from, for Carter: a use-case page or the
  // home page says so in ?from=; anything else is /plan itself.
  const sourcePath = prefill.from ?? "/plan";
  const initial: Partial<TripRequestInput> = idea ? { destinations: idea.destination } : {};

  const siteUrl = getAppUrl();
  // The steps that are written (lib/custom-trips.ts); the ones Carter has not
  // supplied yet are on /plan/how-it-works as markers, not here.
  const steps = PLANNING_STEPS.filter((step): step is { title: string; body: string } => step.body !== null);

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
      <FaqSchema items={answered(CUSTOM_TRIP_FAQ)} />

      {/* Short on a phone, so the first field is on the first screen. */}
      <header className="shell pb-8 pt-24 md:pb-16 md:pt-40">
        <p className="t-rule-label m-0">{PLAN.label}</p>
        <h1 className="t-display mt-4 max-w-[12ch] text-[--text] md:mt-6">{PLAN.headline}</h1>
        <p className="t-lede m-0 mt-4 max-w-measure text-[--text] md:mt-8">{PLAN.lede}</p>
        <p className="m-0 mt-3 max-w-measure font-body text-body-s text-[--text-secondary] md:mt-4 md:text-body">{PLAN.answer}</p>
      </header>

      <section className="shell pb-24 md:pb-32" aria-label="Your trip request">
        <div className="grid gap-16 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] md:gap-20">
          {/* Not wrapped in Reveal: it is above the fold on a desktop, and a
              .reveal sits at opacity 0 until hydration. */}
          <div id="form" className="scroll-mt-28">
            <PlanForm
              initial={initial}
              idea={idea && { slug: idea.slug, name: idea.name }}
              sourcePath={sourcePath}
              responseTime={CONTACT.responseTime}
              // What happens after Send: the steps after "Tell us about your group".
              nextSteps={steps.slice(2)}
            />
          </div>

          <aside className="flex flex-col gap-10" aria-labelledby="how-heading">
            <div>
              <h2 id="how-heading" className="t-heading m-0 text-[--text]">
                How it works
              </h2>
              <ol className="m-0 mt-6 flex list-none flex-col gap-6 p-0">
                {steps.map((step, index) => (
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

            {/* Every use-case page and the ideas, for whoever wants to read
                first, and for crawlers finding their way around. */}
            <nav aria-labelledby="for-heading">
              <h2 id="for-heading" className="t-heading m-0 text-[--text]">
                Who we plan for
              </h2>
              <ul className="m-0 mt-5 flex list-none flex-col gap-3 p-0">
                {USE_CASES.map((useCase) => (
                  <li key={useCase.slug}>
                    <Link
                      href={`/plan/${useCase.slug}`}
                      className="font-body text-body text-[--text] underline decoration-1 underline-offset-4 hover:text-[--accent]"
                    >
                      {useCase.label}
                    </Link>
                  </li>
                ))}
                <li>
                  <Link
                    href="/ideas"
                    className="font-body text-body text-[--text] underline decoration-1 underline-offset-4 hover:text-[--accent]"
                  >
                    Trip ideas
                  </Link>
                </li>
              </ul>
            </nav>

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

      <section className="scheme-stone scheme-paint" aria-labelledby="plan-faq-heading">
        <div className="shell py-20 md:py-28">
          <h2 id="plan-faq-heading" className="t-title m-0 text-[--text]">
            Questions
          </h2>
          <div className="mt-8 max-w-[52rem]">
            <QuestionList questions={CUSTOM_TRIP_FAQ} />
          </div>
        </div>
      </section>
    </main>
  );
}
