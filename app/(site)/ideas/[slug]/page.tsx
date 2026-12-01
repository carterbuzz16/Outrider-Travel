import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BreadcrumbSchema, Button, Todo } from "@/components/ui";
import { pageMetadata } from "@/lib/metadata";
import { SHOW_TODOS } from "@/lib/todo";
import { getAppUrl } from "@/lib/site-url";
import { TRIP_IDEAS, tripIdeaBySlug } from "@/lib/trip-ideas";
import { formatPrice } from "@/lib/trips";
import { groupTypeLabel, planHref } from "@/lib/trip-request";
import { pageForGroupType, type UseCase } from "@/lib/use-cases";
import IdeaCard from "../IdeaCard";
import { TripIdeaSchema } from "../schema";
import { DISPLAY, TEXT_LINK } from "../../plan/how-it-works/parts";

/*
 * One trip idea (1 December 2026), from lib/trip-ideas.ts. Built at deploy
 * time for every idea; any other slug is a 404, so a mistyped link never
 * renders an empty page.
 *
 * In page order: what and where (the summary is the first sentence, written to
 * be quoted on its own), the facts, the photograph if there is one, the idea in
 * a few lines and a sample shape for the days, then "Plan this trip" on
 * espresso, who it suits, and more ideas.
 */

export const dynamicParams = false;

export function generateStaticParams() {
  return TRIP_IDEAS.map((idea) => ({ slug: idea.slug }));
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const idea = tripIdeaBySlug(slug);
  if (!idea) return {};
  return pageMetadata({
    title: idea.name,
    path: `/ideas/${idea.slug}`,
    description: idea.summary.length <= 160 ? idea.summary : `${idea.summary.slice(0, 156).replace(/\s+\S*$/, "")}...`,
  });
}

export default async function TripIdeaPage({ params }: Props) {
  const { slug } = await params;
  const idea = tripIdeaBySlug(slug);
  if (!idea) notFound();

  const siteUrl = getAppUrl();
  const href = planHref({ idea: idea.slug, vibes: idea.vibes });
  const suits = idea.groupTypes
    .map((type) => pageForGroupType(type))
    .filter((useCase): useCase is UseCase => Boolean(useCase));
  const more = TRIP_IDEAS.filter((other) => other.slug !== idea.slug).slice(0, 3);

  // The price only where Carter has given one: on the live site an unpriced
  // idea has no "From" at all, rather than an empty one.
  const shownFacts: { label: string; value: React.ReactNode }[] = [
    { label: "When", value: idea.season },
    { label: "How long", value: idea.length },
    { label: "Good for", value: idea.groupTypes.map(groupTypeLabel).join(", ") },
    ...(idea.fromPrice !== null
      ? [{ label: "From", value: `${formatPrice(idea.fromPrice)} per person` }]
      : SHOW_TODOS
        ? [{ label: "From", value: <Todo>from price per person</Todo> }]
        : []),
  ];

  return (
    <main className="scheme-light scheme-paint">
      <BreadcrumbSchema
        siteUrl={siteUrl}
        trail={[
          { name: "Trip ideas", path: "/ideas" },
          { name: idea.name, path: `/ideas/${idea.slug}` },
        ]}
      />
      <TripIdeaSchema siteUrl={siteUrl} idea={idea} />

      <header className="shell pb-12 pt-32 md:pb-16 md:pt-40">
        <p className="t-label m-0 text-[--text-secondary]">{idea.place}</p>
        <h1 className={`m-0 mt-5 max-w-[16ch] text-display-l md:text-display-xl ${DISPLAY}`}>{idea.name}</h1>
        <p className="m-0 mt-8 max-w-[52ch] font-body text-lede leading-[1.55] text-[--text]">{idea.summary}</p>

        <dl className="m-0 mt-12 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
          {shownFacts.map((fact) => (
            <div key={fact.label}>
              <dt className="t-label text-[--text-secondary]">{fact.label}</dt>
              <dd className="m-0 mt-3 font-display text-display-s font-medium tracking-title text-[--text]">
                {fact.value}
              </dd>
            </div>
          ))}
        </dl>
      </header>

      {idea.image ? (
        <div className="shell">
          <div className="relative aspect-[3/2] overflow-hidden bg-[--surface-inset] md:aspect-[21/9]">
            <Image
              src={idea.image.src}
              alt={idea.image.alt}
              fill
              priority
              sizes="(min-width: 1320px) 1320px, 100vw"
              className="object-cover"
              style={idea.image.position ? { objectPosition: idea.image.position } : undefined}
            />
          </div>
        </div>
      ) : (
        <div className="shell">
          <Todo block>a photograph of {idea.place} that Outrider is licensed to use.</Todo>
        </div>
      )}

      <section className="shell py-16 md:py-24" aria-labelledby="idea-trip">
        <div className="grid gap-12 md:grid-cols-2 md:gap-20">
          <div>
            <h2 id="idea-trip" className="t-heading m-0 text-[--text]">
              The trip
            </h2>
            {idea.body.map((paragraph) => (
              <p key={paragraph.slice(0, 32)} className="m-0 mt-5 max-w-measure font-body text-lede leading-[1.6] text-[--text-secondary]">
                {paragraph}
              </p>
            ))}
          </div>
          <div>
            <h2 className="t-heading m-0 text-[--text]">A sample shape</h2>
            <p className="m-0 mt-5 font-body text-body text-[--text-secondary]">
              Yours is built around your dates and your group.
            </p>
            {idea.itinerary !== null ? (
              <ol className="m-0 mt-8 flex list-none flex-col gap-6 p-0">
                {idea.itinerary.map((day) => (
                  <li key={day.day} className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-4">
                    <span className="t-label pt-1 text-[--accent]">{day.day}</span>
                    <span className="font-body text-body leading-[1.7] text-[--text]">{day.plan}</span>
                  </li>
                ))}
              </ol>
            ) : (
              <Todo block>a sample day-by-day for this idea.</Todo>
            )}
          </div>
        </div>
      </section>

      <section className="scheme-espresso scheme-paint" aria-labelledby="idea-plan">
        <div className="shell flex flex-col items-start gap-8 py-20 md:py-24">
          <h2 id="idea-plan" className={`m-0 max-w-[16ch] text-display-l ${DISPLAY}`}>
            Plan this trip
          </h2>
          <p className="m-0 max-w-[46ch] font-body text-lede leading-[1.55] text-[--text-secondary]">
            Tell us who is coming and when. {idea.place.split(",")[0]} is filled in for you.
          </p>
          <Button href={href} variant="primary" size="lg">
            Plan this trip
          </Button>
        </div>
      </section>

      {suits.length > 0 && (
        <section className="shell pt-20 md:pt-28" aria-labelledby="idea-suits">
          <h2 id="idea-suits" className="t-heading m-0 text-[--text]">
            Good for
          </h2>
          <ul className="m-0 mt-6 flex list-none flex-wrap gap-x-8 gap-y-4 p-0">
            {suits.map((useCase) => (
              <li key={useCase.slug}>
                <Link href={`/plan/${useCase.slug}`} className={`t-label ${TEXT_LINK}`}>
                  {useCase.label}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {more.length > 0 && (
        <section className="shell py-20 md:py-28" aria-labelledby="idea-more">
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <h2 id="idea-more" className="t-heading m-0 text-[--text]">
              More ideas
            </h2>
            <Link href="/ideas" className={`t-label ${TEXT_LINK}`}>
              All trip ideas
            </Link>
          </div>
          <div className="mt-12 grid gap-x-10 gap-y-16 sm:grid-cols-2 lg:grid-cols-3">
            {more.map((other) => (
              <IdeaCard key={other.slug} idea={other} headingLevel="h3" />
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
