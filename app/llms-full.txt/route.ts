import { getAppUrl } from "@/lib/site-url";
import { llmsFullText } from "@/lib/llms";
import { clubFacts } from "@/lib/llms-data";

/*
 * /llms-full.txt: Outrider in plain language for AI assistants (lib/llms.ts says
 * what it is and how far it reaches). Plain text, regenerated with the trip
 * pages so the dates and prices follow /admin/trips.
 */
export const revalidate = 300;

export async function GET() {
  const body = llmsFullText({ siteUrl: getAppUrl(), ...(await clubFacts()) });
  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=0, s-maxage=300, stale-while-revalidate=86400",
    },
  });
}
