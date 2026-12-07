import { getPortalAccess, loadSpringBreakView } from "@/lib/ambassador-portal";
import { checkRateLimit } from "@/lib/rate-limit";
import { SPRING_BREAK_DATES_CONFIRMED } from "@/lib/signup-deadline";

/*
 * GET /api/ambassador/spring-break: the spring break section's numbers, polled
 * by the dashboard once a minute while it is open (2 December 2026), as
 * /api/ambassador/dashboard is for Telluride. Whose numbers is decided by the
 * session alone; the request carries nothing that could name anyone else. No
 * agreement is asked for: spring break needs none. Its own limit, at the same
 * rate as the other poll, so two open sections never starve each other.
 */
export const dynamic = "force-dynamic";

const PRIVATE = { "Cache-Control": "private, no-store, max-age=0" };

function json(body: unknown, status: number, extra: Record<string, string> = {}): Response {
  return Response.json(body, { status, headers: { ...PRIVATE, ...extra } });
}

export async function GET(): Promise<Response> {
  if (!SPRING_BREAK_DATES_CONFIRMED) return json({ error: "not_open" }, 404);
  let access;
  try {
    access = await getPortalAccess();
  } catch (err) {
    console.error(`spring break poll: ${err instanceof Error ? err.message : err}`);
    return json({ error: "unavailable" }, 503);
  }
  if (access.kind === "signed-out") return json({ error: "signed_out" }, 401);
  if (access.kind !== "ambassador") return json({ error: "not_ambassador" }, 403);
  if (!(await checkRateLimit(`amb-sb:${access.userId}`, 40, 10 * 60))) {
    return json({ error: "rate_limited" }, 429, { "Retry-After": "60" });
  }
  const view = await loadSpringBreakView(access.ambassador.code);
  if (!view) return json({ error: "unavailable" }, 503);
  return json(view, 200);
}
