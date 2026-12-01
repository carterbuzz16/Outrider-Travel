import type { Metadata } from "next";
import Link from "next/link";
import { BreadcrumbSchema, Button, FaqSchema, Todo } from "@/components/ui";
import { pageMetadata } from "@/lib/metadata";
import { getAppUrl } from "@/lib/site-url";
import { SHOW_TODOS } from "@/lib/todo";
import { planHref } from "@/lib/trip-request";
import { USE_CASES } from "@/lib/use-cases";
import {
  CUSTOM_TRIP_FAQ,
  GROUP_SIZE_LINE,
  PLANNING_LINE,
  PLANNING_STEPS,
  PRICING_APPROACH,
  WHAT_WE_HANDLE,
} from "@/lib/custom-trips";
import { DISPLAY, PlanningSteps, QuestionList, TEXT_LINK, answered } from "./parts";

export const metadata: Metadata = pageMetadata({
  title: "How Outrider plans fraternity and sorority trips",
  path: "/plan/how-it-works",
  description:
    "How Outrider plans custom trips for fraternities, sororities and friend groups: tell us about the group, we reply within a day, then a plan and a quote.",
  shareTitle: "How Outrider plans group trips",
});

/*
 * The process page (1 December 2026): how a custom trip goes from the form to
 * the trip, for the question "how do we plan a fraternity or sorority trip".
 * The steps, the group size, pricing and the questions are lib/custom-trips.ts,
 * the same ones every /plan/[useCase] page shows, so the process is written
 * once. Unwritten steps and answers are TODO markers on previews and absent on
 * the live site (lib/todo.ts).
 */
export default function HowItWorksPage() {
  const siteUrl = getAppUrl();
  const faqs = answered(CUSTOM_TRIP_FAQ);

  return (
    <main className="scheme-light scheme-paint">
      <BreadcrumbSchema
        siteUrl={siteUrl}
        trail={[
          { name: "Plan your trip", path: "/plan" },
          { name: "How it works", path: "/plan/how-it-works" },
        ]}
      />
      {faqs.length > 0 && <FaqSchema items={faqs} />}

      <header className="shell pb-14 pt-32 md:pb-20 md:pt-40">
        <p className="t-label m-0 text-[--text-secondary]">Plan your trip</p>
        <h1 className={`m-0 mt-5 max-w-[18ch] text-display-l ${DISPLAY}`}>
          How we plan fraternity and sorority trips
        </h1>
        <p className="m-0 mt-8 max-w-[52ch] font-body text-lede leading-[1.55] text-[--text]">
          Outrider plans custom trips for fraternities, sororities and friend groups the same way every time: you
          tell us about the group, we get back to you within a day, we talk it through, and you get one plan with one
          price.
        </p>
        <div className="mt-10">
          <Button href={planHref()} variant="primary" size="lg">
            Plan your trip
          </Button>
        </div>
      </header>

      <section className="scheme-espresso scheme-paint" aria-labelledby="steps-heading">
        <div className="shell py-20 md:py-28">
          <h2 id="steps-heading" className={`m-0 max-w-[16ch] text-display-l ${DISPLAY}`}>
            The steps
          </h2>
          <div className="mt-14">
            <PlanningSteps steps={PLANNING_STEPS} />
          </div>
        </div>
      </section>

      <section className="shell py-16 md:py-24" aria-labelledby="what-heading">
        <div className="grid gap-10 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] md:gap-20">
          <h2 id="what-heading" className="t-heading m-0 text-[--text]">
            What we plan
          </h2>
          <div className="flex flex-col gap-10">
            <p className="m-0 max-w-measure font-body text-lede leading-[1.6] text-[--text]">{PLANNING_LINE}</p>
            {WHAT_WE_HANDLE !== null ? (
              <ul className="m-0 flex list-none flex-col gap-3 p-0">
                {WHAT_WE_HANDLE.map((item) => (
                  <li key={item} className="font-body text-body text-[--text]">
                    {item}
                  </li>
                ))}
              </ul>
            ) : (
              <Todo block>what a custom trip includes as standard.</Todo>
            )}
            <dl className="m-0 grid gap-8 sm:grid-cols-2">
              <div>
                <dt className="t-label text-[--text-secondary]">Group size</dt>
                <dd className="m-0 mt-3 font-body text-body leading-[1.7] text-[--text]">{GROUP_SIZE_LINE}</dd>
              </div>
              {(PRICING_APPROACH !== null || SHOW_TODOS) && (
                <div>
                  <dt className="t-label text-[--text-secondary]">Pricing</dt>
                  <dd className="m-0 mt-3 font-body text-body leading-[1.7] text-[--text]">
                    {PRICING_APPROACH ?? <Todo>how custom trips are priced.</Todo>}
                  </dd>
                </div>
              )}
            </dl>
          </div>
        </div>
      </section>

      <section className="shell pb-16 md:pb-24" aria-labelledby="who-heading">
        <h2 id="who-heading" className="t-heading m-0 text-[--text]">
          Who we plan for
        </h2>
        <ul className="m-0 mt-10 grid list-none gap-x-10 gap-y-10 p-0 sm:grid-cols-2 lg:grid-cols-3">
          {USE_CASES.map((useCase) => (
            <li key={useCase.slug} className="flex flex-col gap-3">
              <h3 className="t-subheading m-0 text-[--text]">
                <Link href={`/plan/${useCase.slug}`} className="no-underline transition-colors duration-fast hover:text-[--accent]">
                  {useCase.label}
                </Link>
              </h3>
              <p className="m-0 font-body text-body leading-[1.7] text-[--text-secondary]">{useCase.description}</p>
            </li>
          ))}
        </ul>
        <p className="m-0 mt-12 font-body text-body text-[--text-secondary]">
          Looking for somewhere to start?{" "}
          <Link href="/ideas" className={TEXT_LINK}>
            See the trip ideas
          </Link>
          .
        </p>
      </section>

      <section className="shell pb-20 md:pb-28" aria-labelledby="questions-heading">
        <div className="grid gap-10 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] md:gap-20">
          <h2 id="questions-heading" className="t-heading m-0 text-[--text]">
            Questions
          </h2>
          <QuestionList questions={CUSTOM_TRIP_FAQ} />
        </div>
      </section>

      <section className="scheme-espresso scheme-paint" aria-labelledby="close-heading">
        <div className="shell flex flex-col items-start gap-8 py-20 md:py-28">
          <h2 id="close-heading" className={`m-0 max-w-[16ch] text-display-l ${DISPLAY}`}>
            Tell us about your group
          </h2>
          <p className="m-0 max-w-[44ch] font-body text-lede leading-[1.55] text-[--text-secondary]">
            Three short steps. Small groups. Well scouted.
          </p>
          <Button href={planHref()} variant="primary" size="lg">
            Plan your trip
          </Button>
        </div>
      </section>
    </main>
  );
}
