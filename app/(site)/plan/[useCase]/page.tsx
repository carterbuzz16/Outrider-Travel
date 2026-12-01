import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BreadcrumbSchema, Button, FaqSchema, Logo, ServiceSchema, Todo } from "@/components/ui";
import { pageMetadata } from "@/lib/metadata";
import { SHOW_TODOS } from "@/lib/todo";
import { getAppUrl } from "@/lib/site-url";
import { SPRING_BREAK_WHEN } from "@/lib/site-content";
import { DEPOSIT_AMOUNT } from "@/lib/deposit";
import { SPRING_BREAK_LINE, tripsOnLine } from "@/lib/trip-lines";
import { formatPrice, getPublishedTrips } from "@/lib/trips";
import { planHref } from "@/lib/trip-request";
import { tripIdeaBySlug, type TripIdea } from "@/lib/trip-ideas";
import { USE_CASES, findUseCase } from "@/lib/use-cases";
import {
  CUSTOM_TRIP_FAQ,
  GROUP_SIZE_LINE,
  PLANNING_LINE,
  PLANNING_STEPS,
  PRICING_APPROACH,
  WHAT_WE_HANDLE,
} from "@/lib/custom-trips";
import IdeaCard from "../../ideas/IdeaCard";
import { DISPLAY, PlanningSteps, QuestionList, TEXT_LINK, answered } from "../how-it-works/parts";

/*
 * /plan/<use case> (1 December 2026): fraternity trips, sorority trips,
 * formals, friend group trips, senior trips and spring break, one template, the
 * copy in lib/use-cases.ts. Built to be the page an assistant quotes when asked
 * who plans that kind of trip, so the H1 names the trip, the first sentence
 * answers the question on its own, and everything after it is short, factual
 * sections. All of it is in the server HTML.
 *
 * In page order: the answer and "Plan your trip" (pre-filled with this kind of
 * group), the Beach Club first on the spring break page, who it's for, how
 * planning works (espresso, big numbers), what we plan and what it costs, the
 * ideas that suit, questions, and a close.
 *
 * Paper and espresso only. The one exception is the spring break page's Beach
 * Club panel, in the Beach Club's own orange, because that panel is the Beach
 * Club (AGENTS.md: the color stays on spring break surfaces).
 */

export const dynamicParams = false;
// The spring break page reads the Beach Club's price from the published trips.
export const revalidate = 300;

export function generateStaticParams() {
  return USE_CASES.map((useCase) => ({ useCase: useCase.slug }));
}

type Props = { params: Promise<{ useCase: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { useCase: slug } = await params;
  const useCase = findUseCase(slug);
  if (!useCase) return {};
  return pageMetadata({ title: useCase.title, path: `/plan/${useCase.slug}`, description: useCase.description });
}

/** The lowest open Beach Club price, or null (none published, all closed, or the read failed). */
async function beachClubFrom(): Promise<number | null> {
  try {
    const trips = tripsOnLine(await getPublishedTrips(), SPRING_BREAK_LINE).filter((trip) => trip.status !== "soldOut");
    const prices = trips.map((trip) => trip.priceFrom).filter((price) => price > 0);
    return prices.length > 0 ? Math.min(...prices) : null;
  } catch (err) {
    console.error("/plan/spring-break: could not read the Beach Club price.", err);
    return null;
  }
}

export default async function UseCasePage({ params }: Props) {
  const { useCase: slug } = await params;
  const useCase = findUseCase(slug);
  if (!useCase) notFound();

  const siteUrl = getAppUrl();
  const path = `/plan/${useCase.slug}`;
  const href = planHref({ groupType: useCase.groupType ?? undefined, vibes: useCase.vibes });
  const ideas = useCase.ideas.map((s) => tripIdeaBySlug(s)).filter((idea): idea is TripIdea => Boolean(idea));
  const isSpringBreak = useCase.slug === "spring-break";
  const beachFrom = isSpringBreak ? await beachClubFrom() : null;
  const others = USE_CASES.filter((other) => other.slug !== useCase.slug);
  // The page's own questions; on the live site, while none of them is answered
  // yet (Formals, 1 December 2026), the shared custom-trip questions that are,
  // so the section is never a heading over nothing. Previews keep the page's own,
  // markers and all, so the gaps stay visible.
  const questions = SHOW_TODOS || answered(useCase.faqs).length > 0 ? useCase.faqs : CUSTOM_TRIP_FAQ;
  const questionsAnswered = answered(questions);

  return (
    <main className="scheme-light scheme-paint">
      <BreadcrumbSchema
        siteUrl={siteUrl}
        trail={[
          { name: "Plan your trip", path: "/plan" },
          { name: useCase.label, path },
        ]}
      />
      <ServiceSchema
        siteUrl={siteUrl}
        path={path}
        name={`${useCase.label} planned by Outrider`}
        description={useCase.answer}
        audience={useCase.audience}
      />
      {questionsAnswered.length > 0 && <FaqSchema items={questionsAnswered} />}

      <header className="shell pb-14 pt-32 md:pb-20 md:pt-40">
        <p className="t-label m-0 text-[--text-secondary]">Plan your trip</p>
        <h1 className={`m-0 mt-5 max-w-[12ch] text-display-l md:text-display-xl ${DISPLAY}`}>{useCase.h1}</h1>
        <p className="m-0 mt-8 max-w-[52ch] font-body text-lede leading-[1.55] text-[--text]">{useCase.answer}</p>
        <div className="mt-10 flex flex-wrap gap-4">
          <Button href={href} variant="primary" size="lg">
            Plan your trip
          </Button>
          <Button href="/plan/how-it-works" variant="secondary" size="lg">
            How it works
          </Button>
        </div>
      </header>

      {isSpringBreak && (
        // The Beach Club first: for most groups it is the answer. Built like
        // the home page's spring break panel: the lock-up, "all-inclusive" as
        // the shout, and the price only ever beside it.
        <section className="scheme-spring scheme-paint" aria-labelledby="beach-club-heading">
          <div className="shell grid gap-10 py-16 md:grid-cols-2 md:items-end md:gap-16 md:py-24">
            <div>
              <Logo
                variant={SPRING_BREAK_LINE.clubLogo}
                width={`${14 * SPRING_BREAK_LINE.clubLogoRatio}rem`}
                className="max-w-full text-[--text]"
              />
              <h2 id="beach-club-heading" className={`m-0 mt-10 text-display-l ${DISPLAY}`}>
                All-inclusive
              </h2>
              <p className="m-0 mt-5 max-w-[40ch] font-body text-lede leading-[1.55] text-[--text]">
                Four nights at Zemi Miches, a brand new resort an hour and a half up the coast from Punta Cana.{" "}
                {SPRING_BREAK_WHEN}.
              </p>
            </div>
            <div className="flex flex-col items-start gap-6">
              {beachFrom !== null && (
                <p className="m-0 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                  <span className="t-micro text-[--text]">From</span>
                  <span className="font-display text-display-m font-medium tracking-title text-[--text]">
                    {formatPrice(beachFrom)}
                  </span>
                  <span className="font-body text-body text-[--text]">per person, all-inclusive</span>
                </p>
              )}
              <p className="m-0 font-body text-body text-[--text]">${DEPOSIT_AMOUNT} down holds your spot.</p>
              <Button href={SPRING_BREAK_LINE.path} variant="primary" size="lg">
                See the Beach Club
              </Button>
            </div>
          </div>
        </section>
      )}

      <section className="shell py-16 md:py-24" aria-labelledby="who-heading">
        <div className="grid gap-10 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] md:gap-20">
          <h2 id="who-heading" className="t-heading m-0 text-[--text]">
            {isSpringBreak ? "When to plan your own" : "Who it's for"}
          </h2>
          <div>
            {useCase.whoFor.map((paragraph) => (
              <p key={paragraph.slice(0, 32)} className="m-0 mb-5 max-w-measure font-body text-lede leading-[1.6] text-[--text-secondary]">
                {paragraph}
              </p>
            ))}
            <h3 className="t-label m-0 mt-10 text-[--text-secondary]">Trips we plan</h3>
            <ul className="m-0 mt-5 flex list-none flex-col gap-3 p-0">
              {useCase.tripKinds.map((kind) => (
                <li key={kind} className="font-display text-display-s font-medium tracking-title text-[--text]">
                  {kind}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="scheme-espresso scheme-paint" aria-labelledby="how-heading">
        <div className="shell py-20 md:py-28">
          <div className="flex flex-wrap items-baseline justify-between gap-6">
            <h2 id="how-heading" className={`m-0 max-w-[16ch] text-display-l ${DISPLAY}`}>
              How it works
            </h2>
            <Link href="/plan/how-it-works" className={`t-label ${TEXT_LINK}`}>
              The full process
            </Link>
          </div>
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
              {/* Pricing is Carter's to write (lib/custom-trips.ts): a marker on
                  previews, and no empty "Pricing" on the live site. */}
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

      {ideas.length > 0 && (
        <section className="shell pb-16 md:pb-24" aria-labelledby="ideas-heading">
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <h2 id="ideas-heading" className="t-heading m-0 text-[--text]">
              Trip ideas that suit
            </h2>
            <Link href="/ideas" className={`t-label ${TEXT_LINK}`}>
              All trip ideas
            </Link>
          </div>
          <div className="mt-12 grid gap-x-10 gap-y-16 sm:grid-cols-2 lg:grid-cols-3">
            {ideas.map((idea) => (
              <IdeaCard key={idea.slug} idea={idea} headingLevel="h3" />
            ))}
          </div>
        </section>
      )}

      <section className="shell pb-20 md:pb-28" aria-labelledby="questions-heading">
        <div className="grid gap-10 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] md:gap-20">
          <div>
            <h2 id="questions-heading" className="t-heading m-0 text-[--text]">
              Questions
            </h2>
            <p className="m-0 mt-5 font-body text-body text-[--text-secondary]">
              More in{" "}
              <Link href="/faq#custom-trips" className={TEXT_LINK}>
                the FAQ
              </Link>
              .
            </p>
          </div>
          <QuestionList questions={questions} />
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
          <Button href={href} variant="primary" size="lg">
            Plan your trip
          </Button>
          <nav aria-label="Other trips we plan" className="mt-6">
            <ul className="m-0 flex list-none flex-wrap gap-x-8 gap-y-4 p-0">
              {others.map((other) => (
                <li key={other.slug}>
                  <Link href={`/plan/${other.slug}`} className={`t-label ${TEXT_LINK}`}>
                    {other.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </section>
    </main>
  );
}
