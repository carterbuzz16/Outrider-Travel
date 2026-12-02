"use client";

import { useEffect, useState } from "react";
import { REFERRAL_NAME_COOKIE, referralFirstName } from "@/lib/referral-cookie";

/*
 * "Invited by Olivia." on /spring-break, for a visitor arriving from an
 * ambassador's link (Carter, 2 December 2026). The page is cached and the same
 * for everyone, so the name is read here, in the browser, from the short-lived
 * cookie the link set beside the referral (lib/referral-cookie.ts). Nothing
 * renders on the server or for anyone without the cookie.
 *
 * Once only: the cookie is cleared as soon as the line is shown, so coming back
 * to the page later shows no line, while the 30-day credit stays exactly as it
 * was (Carter: it showed "every time you go back to the page").
 *
 * It sits above the lock-up in a masthead that is pinned to the bottom of the
 * screen, so appearing after load moves nothing else. A solid spring break chip
 * rather than words on the film: deep espresso on the orange is 4.7:1 whatever
 * frame is behind it.
 */
export default function InvitedBy() {
  const [name, setName] = useState<string | null>(null);

  useEffect(() => {
    const raw = document.cookie
      .split("; ")
      .find((c) => c.startsWith(`${REFERRAL_NAME_COOKIE}=`))
      ?.slice(REFERRAL_NAME_COOKIE.length + 1);
    if (!raw) return;
    const secure = window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${REFERRAL_NAME_COOKIE}=; Max-Age=0; Path=/; SameSite=Lax${secure}`;
    try {
      setName(referralFirstName(decodeURIComponent(raw)));
    } catch {
      // A cookie that isn't valid encoding names nobody.
    }
  }, []);

  if (!name) return null;
  return (
    <p className="scheme-spring scheme-paint m-0 mb-5 w-fit px-3.5 py-2 font-display text-body font-medium leading-snug text-[--text] md:mb-7">
      Invited by {name}.
    </p>
  );
}
