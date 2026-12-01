import type { Metadata } from "next";
import Link from "next/link";
import { BreadcrumbSchema, Button } from "@/components/ui";
import { pageMetadata } from "@/lib/metadata";
import { getAppUrl } from "@/lib/site-url";
import { TRIP_IDEAS } from "@/lib/trip-ideas";
import { planHref } from "@/lib/trip-request";
import { SKI, SPRING_BREAK_LINE } from "@/lib/trip-lines";
import IdeaCard from "./IdeaCard";
import { TripIdeasListSchema } from "./schema";
import { DISPLAY, TEXT_LINK } from "../plan/how-it-works/parts";

export const metadata: Metadata = pageMetadata({
  title: "Trip ideas for college groups",
  path: "/ideas",
  description:
    "Trip ideas Outrider can plan for your group: ski in Park City, wine in Napa, a formal in Charleston, golf in Scottsdale, beaches on 30A and in Cabo.",
  shareTitle: "Trip ideas | Outrider",
});

/*
 * /ideas (1 December 2026): examples of custom trips Outrider can build, every
 * one with "Plan this trip". Carter wanted the page, but not on the home page
 * ("There still needs to be a Trip Ideas page, but not on the main page"), so
 * it is reached from the nav, the footer and the /plan pages.
 *
 * Paper with one espresso band to close, as the rest of the site is built. The
 * ideas are lib/trip-ideas.ts; adding one there adds its card here.
 */
export default function IdeasPage() {
  const siteUrl = getAppUrl();
  return (
    <main className="scheme-light scheme-paint">
      <BreadcrumbSchema siteUrl={siteUrl} trail={[{ name: "Trip ideas", path: "/ideas" }]} />
      {TRIP_IDEAS.length > 0 && <TripIdeasListSchema siteUrl={siteUrl} ideas={TRIP_IDEAS} />}

      <header className="shell pb-14 pt-32 md:pb-20 md:pt-40">
        <p className="t-label m-0 text-[--text-secondary]">Plan your trip</p>
        <h1 className={`m-0 mt-5 max-w-[12ch] text-display-l md:text-display-xl ${DISPLAY}`}>Trip ideas</h1>
        <p className="m-0 mt-8 max-w-[46ch] font-body text-lede leading-[1.55] text-[--text]">
          Places we can take your group. Each one is a starting point: pick it, tell us your dates and your budget,
          and we build the trip around them.
        </p>
      </header>

      <section aria-label="Trip ideas" className="shell pb-20 md:pb-28">
        {TRIP_IDEAS.length > 0 ? (
          <div className="grid gap-x-10 gap-y-16 sm:grid-cols-2 lg:grid-cols-3">
            {TRIP_IDEAS.map((idea) => (
              <IdeaCard key={idea.slug} idea={idea} />
            ))}
          </div>
        ) : (
          <p className="m-0 max-w-measure font-body text-lede text-[--text-secondary]">
            New ideas are on the way. In the meantime, tell us where you want to go.
          </p>
        )}
      </section>

      {/* The two clubs, named once, so someone browsing ideas knows Outrider
          also runs trips of its own. Plain links on paper: the club colors stay
          on the clubs' own surfaces. */}
      <section aria-labelledby="clubs-heading" className="shell pb-20 md:pb-28">
        <h2 id="clubs-heading" className="t-heading m-0 max-w-[24ch] text-[--text]">
          Or join one of ours
        </h2>
        <p className="m-0 mt-5 max-w-measure font-body text-body leading-[1.8] text-[--text-secondary]">
          Outrider runs two trips of its own, already planned:{" "}
          <Link href={SKI.path} className={TEXT_LINK}>
            the {SKI.club} in Telluride
          </Link>{" "}
          and{" "}
          <Link href={SPRING_BREAK_LINE.path} className={TEXT_LINK}>
            the {SPRING_BREAK_LINE.club}, all-inclusive in Punta Cana
          </Link>
          .
        </p>
      </section>

      <section className="scheme-espresso scheme-paint" aria-labelledby="ideas-close">
        <div className="shell flex flex-col items-start gap-8 py-20 md:py-28">
          <h2 id="ideas-close" className={`m-0 max-w-[16ch] text-display-l ${DISPLAY}`}>
            Somewhere else in mind
          </h2>
          <p className="m-0 max-w-[44ch] font-body text-lede leading-[1.55] text-[--text-secondary]">
            Tell us where, or tick that you want help choosing. Small groups. Well scouted.
          </p>
          <Button href={planHref()} variant="primary" size="lg">
            Plan your trip
          </Button>
        </div>
      </section>
    </main>
  );
}
