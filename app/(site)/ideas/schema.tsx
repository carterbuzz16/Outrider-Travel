import type { TripIdea } from "@/lib/trip-ideas";

/*
 * Structured data the trip ideas need and components/ui/StructuredData.tsx
 * does not have: a TouristTrip with no Offer (an idea is not on sale, so it
 * must not claim a price or availability) and the index as an ItemList.
 */

/** "<" escaped, as in StructuredData.tsx, so copy can never close the tag. */
function jsonLd(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

export function TripIdeaSchema({ siteUrl, idea }: { siteUrl: string; idea: TripIdea }) {
  const url = `${siteUrl}/ideas/${idea.slug}`;
  const data = {
    "@context": "https://schema.org",
    "@type": "TouristTrip",
    name: idea.name,
    url,
    description: idea.summary,
    touristType: "College groups",
    ...(idea.image ? { image: `${siteUrl}${idea.image.src}` } : {}),
    itinerary: { "@type": "Place", name: idea.place },
    provider: { "@type": "TravelAgency", name: "Outrider", url: siteUrl },
  };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(data) }} />;
}

export function TripIdeasListSchema({ siteUrl, ideas }: { siteUrl: string; ideas: TripIdea[] }) {
  const data = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Trip ideas from Outrider",
    itemListElement: ideas.map((idea, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: idea.name,
      url: `${siteUrl}/ideas/${idea.slug}`,
    })),
  };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(data) }} />;
}
