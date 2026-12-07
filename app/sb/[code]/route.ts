import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkRateLimit } from "@/lib/rate-limit";
import { ipFromHeaders } from "@/lib/ip";
import { lookupShareLink } from "@/lib/referral";
import {
  REFERRAL_COOKIE,
  REFERRAL_COOKIE_OPTIONS,
  REFERRAL_NAME_COOKIE,
  REFERRAL_NAME_COOKIE_OPTIONS,
} from "@/lib/referral-cookie";

/*
 * An ambassador's spring break share link, outrider.travel/sb/ADAMS (Carter,
 * 2 December 2026: "the main thing is a personal link an ambassador can text to
 * friends"). It remembers the ambassador in the same 30-day cookie a ?ref= link
 * sets (lib/referral-cookie.ts), so checkout's Ambassador code box is already
 * filled and nobody types a code, then sends the visitor to /spring-break.
 *
 * The page it lands on is clean, with no ?ref= on it: the cookie is already
 * set, so a friend who shares the address bar onward shares the page, not the
 * credit. Anything else on the link (utm_source, fbclid) goes along, as on every
 * other redirect into a trip page.
 *
 * A code that is unknown, switched off, expired or no ambassador's still lands
 * on /spring-break, and leaves any cookie already set alone, exactly as a bad
 * ?ref= does: a mistyped link never wipes a good one. Lookups share the ?ref=
 * links' per-IP limit (middleware.ts), so neither can be used to walk the codes.
 */

export const dynamic = "force-dynamic";

const REF_LOOKUPS_PER_WINDOW = 60;
const REF_WINDOW_SECONDS = 10 * 60;

export async function GET(request: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  const { code: raw } = await params;

  const target = new URL("/spring-break", request.nextUrl.origin);
  for (const [key, value] of request.nextUrl.searchParams) {
    if (key !== "ref") target.searchParams.append(key, value);
  }
  const response = NextResponse.redirect(target, 307);
  // Per visitor: a shared cache must never hand one visitor's cookie to the next.
  response.headers.set("Cache-Control", "private, no-store");

  const allowed = await checkRateLimit(
    `ref-ip:${ipFromHeaders(request.headers)}`,
    REF_LOOKUPS_PER_WINDOW,
    REF_WINDOW_SECONDS,
  );
  if (!allowed) return response;

  const found = await lookupShareLink(createAdminClient(), raw);
  if (!found) return response;

  response.cookies.set(REFERRAL_COOKIE, found.code, REFERRAL_COOKIE_OPTIONS);
  if (found.firstName) response.cookies.set(REFERRAL_NAME_COOKIE, found.firstName, REFERRAL_NAME_COOKIE_OPTIONS);
  else response.cookies.delete(REFERRAL_NAME_COOKIE);
  return response;
}
