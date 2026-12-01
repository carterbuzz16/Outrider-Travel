import { isValidElement, type ReactNode } from "react";
import { CONTACT, LEGAL_NAME } from "@/lib/site-content";

/**
 * JSON for a <script type="application/ld+json">. JSON.stringify leaves "<"
 * alone, so a trip name or description containing "</script>" would close the
 * tag early and the rest would be parsed as HTML. Escaped as \u003c, which is
 * still the same string to any JSON parser.
 */
function jsonLd(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

/**
 * JSON-LD for search engines.
 *
 * Emitted as a script tag rather than markup because that is the only form
 * Google reads it in. Values come from the same content and trip data the page
 * renders, so the two cannot disagree, which is the thing structured data gets
 * penalised for.
 */

export function OrganizationSchema({ siteUrl }: { siteUrl: string }) {
  // Custom trips joined the clubs on 1 December 2026, so the description names
  // both, in the words the /plan pages use: this node is what an answer engine
  // reads to decide what kind of company Outrider is. LinkedIn joins sameAs
  // once CONTACT.linkedin is filled in.
  const data = {
    "@context": "https://schema.org",
    "@type": "TravelAgency",
    "@id": `${siteUrl}/#organization`,
    name: "Outrider",
    legalName: LEGAL_NAME,
    url: siteUrl,
    email: CONTACT.email,
    areaServed: { "@type": "Country", name: "United States" },
    address: { "@type": "PostalAddress", addressLocality: "Auburn", addressRegion: "AL", addressCountry: "US" },
    description:
      "Outrider plans group trips for college students: custom trips for fraternities, sororities, formals, senior trips and friend groups, and its own club trips, a ski week in Telluride and an all-inclusive spring break in Punta Cana.",
    knowsAbout: ["College group travel", "Fraternity trips", "Sorority trips", "Formal trips", "Spring break trips", "Ski trips"],
    sameAs: [CONTACT.instagram, ...(CONTACT.linkedin ? [CONTACT.linkedin] : [])],
    logo: `${siteUrl}/icon.svg`,
  };

  // The WebSite node is what lets a search result name the site "Outrider"
  // rather than guessing a name from the domain.
  const site = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "Outrider",
    url: siteUrl,
  };

  return (
    <>
      <script
        type="application/ld+json"
        // The content is our own, built from typed data above, not user input.
        dangerouslySetInnerHTML={{ __html: jsonLd(data) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(site) }}
      />
    </>
  );
}

/**
 * The plain text of a JSX answer.
 *
 * FAQ answers are written as JSX so they can link to the clause they cite, but
 * structured data wants a string. Walking the tree here, rather than keeping a
 * second plain-text copy of every answer, is what stops the two drifting apart.
 */
export function nodeText(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(nodeText).join("");
  if (isValidElement<{ children?: ReactNode }>(node)) return nodeText(node.props.children);
  return "";
}

/** FAQPage markup, from the same questions the page renders. */
export function FaqSchema({ items }: { items: { q: string; a: ReactNode }[] }) {
  const data = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: {
        "@type": "Answer",
        // JSX source line breaks arrive as runs of whitespace.
        text: nodeText(item.a).replace(/\s+/g, " ").trim(),
      },
    })),
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: jsonLd(data) }}
    />
  );
}

export function TripSchema({
  siteUrl,
  trip,
}: {
  siteUrl: string;
  trip: {
    id: string;
    name: string;
    destination: string;
    description: string | null;
    startDate: string;
    endDate: string;
    priceFrom: number;
    images: string[];
    bookable: boolean;
  };
}) {
  const url = `${siteUrl}/trips/${trip.id}`;
  const data = {
    "@context": "https://schema.org",
    "@type": "TouristTrip",
    name: trip.name,
    url,
    description: trip.description ?? undefined,
    image: trip.images.map((src) => `${siteUrl}${src}`),
    touristType: "College groups",
    itinerary: {
      "@type": "Place",
      name: trip.destination,
    },
    offers: {
      "@type": "Offer",
      price: trip.priceFrom,
      priceCurrency: "USD",
      url,
      // Reflects the real state: while bookings are closed this must not claim
      // the trip is purchasable, or the listing is wrong the moment it is read.
      availability: trip.bookable
        ? "https://schema.org/InStock"
        : "https://schema.org/PreOrder",
      validFrom: trip.startDate,
    },
    startDate: trip.startDate,
    endDate: trip.endDate,
    provider: {
      "@type": "TravelAgency",
      name: "Outrider",
      url: siteUrl,
    },
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: jsonLd(data) }}
    />
  );
}

/**
 * BreadcrumbList: where a page sits under the home page, for search results
 * and answer engines that show a trail. `trail` excludes Home, which is
 * added first; the last item is the page itself. Paths, not URLs: they are
 * made absolute against siteUrl so a preview deploy never points at itself.
 */
export function BreadcrumbSchema({
  siteUrl,
  trail,
}: {
  siteUrl: string;
  trail: { name: string; path: string }[];
}) {
  const items = [{ name: "Home", path: "/" }, ...trail];
  const data = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: item.path === "/" ? siteUrl : `${siteUrl}${item.path}`,
    })),
  };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(data) }} />;
}

/**
 * A custom-trip service (the /plan pages, 1 December 2026): what Outrider plans
 * and for whom, so an assistant asked "who plans sorority trips" can match the
 * page to the question. No price and no rating: neither exists to state.
 */
export function ServiceSchema({
  siteUrl,
  path,
  name,
  description,
  audience,
}: {
  siteUrl: string;
  path: string;
  name: string;
  description: string;
  /** Who it is for, e.g. "Sorority chapters". */
  audience: string;
}) {
  const data = {
    "@context": "https://schema.org",
    "@type": "Service",
    name,
    serviceType: "Group trip planning",
    description,
    url: `${siteUrl}${path}`,
    areaServed: { "@type": "Country", name: "United States" },
    audience: { "@type": "Audience", audienceType: audience },
    provider: { "@type": "TravelAgency", name: "Outrider", url: siteUrl },
  };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(data) }} />;
}

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/** "2027-03-08", "2027-03-12" to "March 8 to 12, 2027", the way an answer would say it. */
export function spokenRange(start: string, end: string): string {
  const [sy, sm, sd] = start.split("-").map(Number);
  const [ey, em, ed] = end.split("-").map(Number);
  if (sy === ey && sm === em) return `${MONTH_NAMES[sm - 1]} ${sd} to ${ed}, ${sy}`;
  if (sy === ey) return `${MONTH_NAMES[sm - 1]} ${sd} to ${MONTH_NAMES[em - 1]} ${ed}, ${sy}`;
  return `${MONTH_NAMES[sm - 1]} ${sd}, ${sy} to ${MONTH_NAMES[em - 1]} ${ed}, ${ey}`;
}

/**
 * A club trip's departures (/telluride, /spring-break; 1 December 2026), one
 * TouristTrip each, with its Offer: the dates, the lowest package price and
 * whether it can be booked. Fed from the published trips the page itself
 * shows, so the markup moves with /admin/trips. `offerNote` says what the
 * price covers ("All-inclusive" on spring break, AGENTS.md: beside every
 * price).
 */
export function ClubTripSchema({
  siteUrl,
  path,
  name,
  description,
  place,
  image,
  offerNote,
  departures,
}: {
  siteUrl: string;
  path: string;
  /** "Outrider Ski Club", "Outrider Beach Club". */
  name: string;
  description: string;
  /** "Telluride, Colorado". */
  place: string;
  /** A path under /public. */
  image: string;
  offerNote?: string;
  departures: { startDate: string; endDate: string; priceFrom: number; bookable: boolean }[];
}) {
  const url = `${siteUrl}${path}`;
  const data = departures
    .filter((departure) => departure.priceFrom > 0)
    .map((departure) => ({
      "@context": "https://schema.org",
      "@type": "TouristTrip",
      name: `${name}, ${spokenRange(departure.startDate, departure.endDate)}`,
      url,
      description,
      image: `${siteUrl}${image}`,
      touristType: "College students",
      itinerary: { "@type": "Place", name: place },
      startDate: departure.startDate,
      endDate: departure.endDate,
      offers: {
        "@type": "Offer",
        price: departure.priceFrom,
        priceCurrency: "USD",
        url,
        ...(offerNote && { description: offerNote }),
        availability: departure.bookable ? "https://schema.org/InStock" : "https://schema.org/SoldOut",
      },
      provider: { "@type": "TravelAgency", "@id": `${siteUrl}/#organization`, name: "Outrider", url: siteUrl },
    }));
  if (data.length === 0) return null;
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(data) }} />;
}
