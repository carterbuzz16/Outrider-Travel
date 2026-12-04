import Image from "next/image";
import Link from "next/link";
import { planHref, vibeLabel } from "@/lib/trip-request";
import type { TripIdea } from "@/lib/trip-ideas";
import { DISPLAY, TEXT_LINK } from "../plan/how-it-works/parts";

/**
 * One trip idea, as a card: the photograph (or, until Carter supplies one, the
 * place set in capitals on espresso), then the facts, then two ways on: the
 * idea's own page ("See the trip", also the photograph and the name) and "Plan this trip", which opens /plan with the place and
 * the vibes filled in. Two links rather than one whole-card link, because a
 * link cannot sit inside another.
 *
 * Used on /ideas, on each idea page ("More ideas") and on the /plan use-case
 * pages, always on paper.
 */
export default function IdeaCard({ idea, headingLevel = "h2" }: { idea: TripIdea; headingLevel?: "h2" | "h3" }) {
  const Heading = headingLevel;
  const town = idea.place.split(",")[0];
  return (
    <article className="flex flex-col">
      {idea.image ? (
        // The photograph opens the trip too: it is what people tap (Carter, 4
        // December 2026: "when you click, see the trip"). Out of the tab order
        // and hidden from screen readers, since the name below is the same link.
        <Link
          href={`/ideas/${idea.slug}`}
          tabIndex={-1}
          aria-hidden="true"
          className="group relative block aspect-[4/3] overflow-hidden bg-[--surface-inset]"
        >
          <Image
            src={idea.image.src}
            alt=""
            fill
            sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 100vw"
            className="object-cover transition-transform duration-slow ease-out group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
            style={idea.image.position ? { objectPosition: idea.image.position } : undefined}
          />
        </Link>
      ) : (
        // No photograph yet: the place, large, on espresso. Decorative, since
        // the place is said again just below.
        <div aria-hidden="true" className="scheme-espresso scheme-paint flex aspect-[4/3] items-end p-6 md:p-8">
          <span className={`text-balance text-display-m ${DISPLAY}`}>{town}</span>
        </div>
      )}

      <p className="t-label m-0 mt-6 text-[--text-secondary]">{idea.place}</p>
      <Heading className="t-subheading m-0 mt-3 text-[--text]">
        <Link href={`/ideas/${idea.slug}`} className="no-underline transition-colors duration-fast hover:text-[--accent]">
          {idea.name}
        </Link>
      </Heading>
      <p className="m-0 mt-3 font-body text-body leading-[1.7] text-[--text-secondary]">{idea.summary}</p>
      <p className="m-0 mt-4 font-body text-body-s text-[--text-secondary]">
        {idea.season}. {idea.length}. {idea.vibes.map(vibeLabel).join(", ")}.
      </p>
      <div className="mt-auto flex flex-wrap gap-x-6 gap-y-3 pt-6">
        <Link href={planHref({ idea: idea.slug })} className={`t-label ${TEXT_LINK}`}>
          Plan this trip<span className="sr-only">: {idea.name}</span>
        </Link>
        <Link href={`/ideas/${idea.slug}`} className={`t-label ${TEXT_LINK}`}>
          <span className="sr-only">{idea.name}: </span>See the trip
        </Link>
      </div>
    </article>
  );
}
