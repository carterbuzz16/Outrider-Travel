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
import { planHref } from "@/lib/trip-request";
import IdeaCard from "../IdeaCard";
import { TripIdeaSchema } from "../schema";
import { DISPLAY, TEXT_LINK } from "../../plan/how-it-works/parts";

/*
 * One trip idea (1 December 2026), from lib/trip-ideas.ts. Built at deploy
 * time for every idea; any other slug is a 404, so a mistyped link never
 * renders an empty page.
 *
 * Built out on 4 December 2026 (Carter: "fully built out with pictures and
 * actual plans"), like the club pages: the place full bleed with the name set
 * on it in Extrabold capitals, the facts, the trip day by day, more photographs,
 * then "Plan this trip" on espresso and more ideas. No "who it's for"
 * block: Carter, 4 December 2026, it "screams AI". The summary
 * stays the first sentence under the name, written to be quoted on its own.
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
  const href = planHref({ idea: idea.slug });
  const more = TRIP_IDEAS.filter((other) => other.slug !== idea.slug).slice(0, 3);

  // The price only where Carter has given one: on the live site an unpriced
  // idea has no "From" at all, rather than an empty one.
  const shownFacts: { label: string; value: React.ReactNode }[] = [
    { label: "When", value: idea.season },
    { label: "How long", value: idea.length },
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

      {/* The place, full bleed. The nav sits over it (SiteNav), so the head
          fade carries the bar and the foot fade carries the name. */}
      <section
        className="scheme-espresso relative isolate flex min-h-[78svh] flex-col justify-end overflow-hidden bg-[--color-espresso-deep] md:min-h-[86svh]"
        aria-labelledby="idea-name"
      >
        {idea.image ? (
          <Image
            src={idea.image.src}
            alt={idea.image.alt}
            fill
            priority
            sizes="100vw"
            quality={85}
            className="-z-10 object-cover"
            style={idea.image.position ? { objectPosition: idea.image.position } : undefined}
          />
        ) : (
          <div className="absolute inset-x-0 top-1/3 -z-10 px-6">
            <Todo block>a photograph of {idea.place} that Outrider is licensed to use.</Todo>
          </div>
        )}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[rgb(31_26_23_/_0.18)]" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-40 bg-gradient-to-b from-[rgb(42_35_32_/_0.7)] to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-[70%] bg-gradient-to-t from-[rgb(31_26_23_/_0.9)] via-[rgb(31_26_23_/_0.5)] to-transparent"
        />
        <div className="shell pb-12 pt-40 md:pb-16">
          <p className="t-label m-0 text-[--text]">{idea.place}</p>
          <h1 id="idea-name" className={`m-0 mt-4 max-w-[14ch] text-[clamp(2.75rem,7vw,6.5rem)] ${DISPLAY}`}>
            {idea.name}
          </h1>
          <p className="m-0 mt-6 max-w-[52ch] font-body text-lede leading-[1.5] text-[--text]">{idea.summary}</p>
        </div>
      </section>

      <div className="shell pt-14 md:pt-20">
        <dl className="m-0 grid grid-cols-2 gap-x-8 gap-y-8 lg:grid-cols-4">
          {shownFacts.map((fact) => (
            <div key={fact.label}>
              <dt className="t-label text-[--text-secondary]">{fact.label}</dt>
              <dd className="m-0 mt-3 font-display text-display-s font-medium tracking-title text-[--text]">
                {fact.value}
              </dd>
            </div>
          ))}
        </dl>
      </div>

      <section className="shell py-16 md:py-24" aria-labelledby="idea-trip">
        <div className="grid gap-14 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] md:gap-20">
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
            <h2 className="t-heading m-0 text-[--text]">Day by day</h2>
            <p className="m-0 mt-5 font-body text-body text-[--text-secondary]">
              A sample plan. Yours is built around your dates and your group.
            </p>
            {idea.itinerary !== null ? (
              <ol className="m-0 mt-10 flex list-none flex-col gap-10 p-0">
                {idea.itinerary.map((day) => (
                  <li key={day.day} className="grid gap-2 sm:grid-cols-[6rem_minmax(0,1fr)] sm:gap-6">
                    <span className="t-label pt-1.5 text-[--accent]">{day.day}</span>
                    <span>
                      <span className="block font-display text-display-s font-medium tracking-title text-[--text]">
                        {day.title}
                      </span>
                      <span className="mt-2 block font-body text-body leading-[1.7] text-[--text-secondary]">{day.plan}</span>
                    </span>
                  </li>
                ))}
              </ol>
            ) : (
              <Todo block>a sample day-by-day for this idea.</Todo>
            )}
          </div>
        </div>
      </section>

      {/* More of the place: two or three photographs, each shown whole at its
          own shape (Carter, 4 December 2026: cropped ones "don't look great").
          Full width one above the other on a phone; from md, one row at one
          height, each as wide as its shape needs (flex-grow is its aspect
          ratio, so the row adds up exactly). */}
      {idea.gallery.length > 0 && (
        <section className="shell pb-20 md:pb-28" aria-label={`More of ${idea.place.split(",")[0]}`}>
          <div className="flex flex-col gap-3 md:flex-row md:gap-4">
            {idea.gallery.map((photo) => {
              const ratio = photo.width / photo.height;
              return (
                <div
                  key={photo.src}
                  className="relative min-w-0 overflow-hidden bg-[--surface-inset] md:basis-0"
                  style={{ aspectRatio: `${photo.width} / ${photo.height}`, flexGrow: ratio }}
                >
                  <Image
                    src={photo.src}
                    alt={photo.alt}
                    fill
                    sizes={`(min-width: 768px) ${Math.round((ratio / idea.gallery.reduce((sum, p) => sum + p.width / p.height, 0)) * 100)}vw, 100vw`}
                    className="object-cover"
                  />
                </div>
              );
            })}
          </div>
        </section>
      )}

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
