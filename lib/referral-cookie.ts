/*
 * The referral cookie: which ambassador sent this browser (27 October 2026).
 *
 * Any page opened with ?ref=<code>, for example outrider.travel/telluride?ref=stein,
 * remembers that ambassador for 30 days, and checkout fills its "Referred by"
 * box from it (lib/referral.ts). middleware.ts sets it, before the page
 * renders, and only for a live ambassador code: a ref that matches nothing
 * leaves the cookie as it was, so a mistyped second link never wipes a good
 * first one. A second ambassador's good link replaces the first: the most
 * recent wins.
 *
 * Pure and edge-safe: the middleware imports it, and cannot import the
 * server-only modules that talk to the database through the admin client.
 */

export const REFERRAL_COOKIE = "outrider_ref";
export const REFERRAL_MAX_AGE_SECONDS = 30 * 24 * 60 * 60;

export const REFERRAL_COOKIE_OPTIONS = {
  // Read on the server only, at checkout. No page script needs it.
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: REFERRAL_MAX_AGE_SECONDS,
};

/*
 * Who sent them, for "Invited by Olivia." on /spring-break (2 December 2026).
 * Set by an ambassador's spring break link beside the referral cookie, holding
 * the ambassador's first name and nothing else. The page is cached for everyone,
 * so the line is drawn in the browser, which is why this one is readable by page
 * script. It never decides a credit: checkout reads the code from the httpOnly
 * cookie above, and this is only ever shown.
 *
 * Shown once, on arrival from the link, and never again (Carter, 2 December
 * 2026: it showed "every time you go back to the page, even without /adams in
 * the URL"). So it lives only long enough to cover the redirect and the page
 * load, and the page clears it the moment it shows the line (InvitedBy.tsx).
 * The credit itself is the 30-day cookie above, untouched by any of this.
 */
export const REFERRAL_NAME_COOKIE = "outrider_ref_by";

export const REFERRAL_NAME_MAX_AGE_SECONDS = 5 * 60;

export const REFERRAL_NAME_COOKIE_OPTIONS = {
  ...REFERRAL_COOKIE_OPTIONS,
  httpOnly: false,
  maxAge: REFERRAL_NAME_MAX_AGE_SECONDS,
};

/**
 * The part of an ambassador's name a stranger's browser is told: the first word,
 * letters only, capped, so "Olivia Adams" is "Olivia". Null when nothing is left.
 * The page runs the same rule again on what it reads back.
 */
export function referralFirstName(name: unknown): string | null {
  if (typeof name !== "string") return null;
  const first = name.trim().split(/\s+/)[0] ?? "";
  const letters = first.replace(/[^\p{L}\p{M}'-]/gu, "").replace(/^['-]+|['-]+$/g, "").slice(0, 24);
  return letters.length > 0 ? letters.charAt(0).toUpperCase() + letters.slice(1) : null;
}

/**
 * An ambassador's spring break share link, as a path (2 December 2026): short
 * enough to text, /sb/ADAMS. app/sb/[code]/route.ts remembers the ambassador
 * and sends the visitor on to /spring-break. Spring break only: Telluride's
 * links stay /telluride?ref=.
 */
export function shareLinkPath(code: string): string {
  return `/sb/${code.toUpperCase()}`;
}

/**
 * A code as discount_codes stores it, by the same rule as
 * normalizeDiscountCode (lib/discount-codes.ts), so ?ref=stein, ?ref=Stein
 * and ?ref=STEIN are one ambassador. Null when nothing usable is left.
 */
export function normalizeReferralCode(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const code = raw.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 32);
  return code.length > 0 ? code : null;
}

/**
 * Whether a discount_codes row is an ambassador's code that can be used now:
 * worth $0 (an attribution code, tracking_only_codes migration), switched on,
 * and not past its expires_at. A code that takes money off is never one,
 * however it is typed, and nor is a no-deposit code (NODEPOSIT,
 * lib/deposit-waiver.ts), which is worth $0 too but credits nobody.
 */
export function isLiveAttributionCode(
  row: {
    amount: number | string | null;
    percent_off: number | null;
    active: boolean;
    expires_at: string | null;
    waives_deposit?: boolean | null;
  },
  now: Date = new Date(),
): boolean {
  return (
    row.amount !== null &&
    Number(row.amount) === 0 &&
    row.percent_off === null &&
    row.waives_deposit !== true &&
    isLiveAmbassadorCode(row, now)
  );
}

/**
 * Whether an ambassador's code can be used now, whatever it takes off: switched
 * on, and not past its expires_at. Spring break takes no ambassador discounts
 * (Carter, 10 November 2026), so there every ambassador's code only tracks,
 * the twenty set to $400 off for Telluride included. Only ever asked of a row
 * already known to be an ambassador's (the ambassadors join).
 */
export function isLiveAmbassadorCode(
  row: { active: boolean; expires_at: string | null },
  now: Date = new Date(),
): boolean {
  return row.active && (row.expires_at === null || Date.parse(row.expires_at) > now.getTime());
}

/**
 * The spring break page, where an ambassador's link (referralPath, the
 * landingPath /spring-break) is credited for any ambassador's code. Everywhere
 * else a link is credited for a $0 code only, as it always has been, so
 * Telluride's links work exactly as before.
 */
export function isSpringBreakPath(pathname: string): boolean {
  return pathname === "/spring-break" || pathname.startsWith("/spring-break/");
}

/**
 * The pages where an ambassador's link is credited for any of their codes, not
 * only a $0 one: spring break, where they take nothing off (above), and the custom
 * trip pages (1 December 2026), /plan and /ideas, where a request takes no code
 * at all and the ambassador who sent it is simply recorded on it
 * (app/(site)/plan/actions.ts). Telluride's pages are not among them, so its
 * links work exactly as before. A $400 code's cookie set here is harmless at a
 * Telluride checkout: lookupReferral reads it as no referral and fills nothing.
 */
export function creditsAnyAmbassadorCode(pathname: string): boolean {
  return (
    isSpringBreakPath(pathname) ||
    pathname === "/plan" ||
    pathname.startsWith("/plan/") ||
    pathname === "/ideas" ||
    pathname.startsWith("/ideas/")
  );
}

/**
 * How the code on a booking got there, for discount_redemptions.source: "link"
 * only when checkout's box says it was filled from a ?ref= link AND this
 * browser's cookie holds that same code; anything else was typed. So a code
 * typed at checkout always beats the cookie (it is a different code, or the
 * box was not filled from the link), and a page cannot claim a link it never
 * had (createBooking).
 */
export function attributionSource(
  claimed: string,
  boxFilledFrom: unknown,
  cookieCode: string | null,
): "link" | "typed" {
  return boxFilledFrom === "link" && cookieCode !== null && claimed === cookieCode ? "link" : "typed";
}
