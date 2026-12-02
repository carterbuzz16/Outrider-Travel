"use client";

import { useEffect, useRef, useState } from "react";
import { Button, cn } from "@/components/ui";
import type { SpringBreakView } from "@/lib/ambassador-rules";
import { AMBASSADOR_PORTAL } from "@/lib/site-content";
import CopyValue from "./CopyValue";

const COPY = AMBASSADOR_PORTAL.springBreak;

/*
 * Spring break, the dashboard's first tab (Carter, 2 December 2026). Every
 * ambassador with the portal sees it, with no agreement in front of it: the
 * count and what it has earned, the link to text, a text ready to send, their
 * friends, and their own trip. All of it on the Beach Club's orange
 * (.scheme-beach-club, set by TripTabs), with paper for the filled button and
 * the lit bars, and never club blue or an espresso block: "That's all ski."
 *
 * The numbers are rendered by the server (page.tsx), then refreshed from
 * /api/ambassador/spring-break once a minute while the tab is visible and again
 * when it comes back into view, the same rhythm as Telluride's count, so a
 * friend's payment shows within a minute on a dashboard kept on a home screen.
 */

const POLL_MS = 60_000;

function dollars(n: number): string {
  return `$${n.toLocaleString("en-US")}`;
}

export default function SpringBreak({
  initial,
  link,
  message,
  perFriend,
  closed,
  bookHref,
}: {
  initial: SpringBreakView;
  /** Their full share link, https://www.outrider.travel/sb/ADAMS. */
  link: string;
  /** The text to send, with the link already in it. */
  message: string;
  /** What each paid friend takes off their own trip. */
  perFriend: number;
  /** Every spring break week has stopped taking bookings: nothing left to share. */
  closed: boolean;
  bookHref: string;
}) {
  const [view, setView] = useState(initial);
  const reloading = useRef(false);

  useEffect(() => setView(initial), [initial]);

  useEffect(() => {
    let stopped = false;
    async function refresh() {
      if (document.visibilityState !== "visible" || reloading.current) return;
      try {
        const res = await fetch("/api/ambassador/spring-break", { cache: "no-store", credentials: "same-origin" });
        if (res.status === 401 || res.status === 403) {
          // The session or the access changed under the page: the server decides again.
          reloading.current = true;
          window.location.reload();
          return;
        }
        if (!res.ok) return;
        const next = (await res.json()) as SpringBreakView;
        if (!stopped && typeof next.paid === "number") setView(next);
      } catch {
        // Offline for a moment: the next tick tries again.
      }
    }
    const id = window.setInterval(refresh, POLL_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      window.clearInterval(id);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  const segments = Array.from({ length: view.goal }, (_, i) => i < view.paid);
  const shown = link.replace(/^https?:\/\//, "");

  return (
    <section aria-labelledby="spring-break-title">
      {/* The count: short lines only. Deep espresso on the orange measures 4.7:1
          (app/globals.css, .scheme-beach-club). */}
      <div>
        <div className="shell-narrow pb-6 pt-8 md:pb-8 md:pt-12">
          {/* The tab above already says spring break. */}
          <h2 id="spring-break-title" className="sr-only">
            {COPY.label}
          </h2>
          <p className="t-rule-label text-[--text]">Hi, {view.firstName}</p>
          <p
            className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1"
            aria-live="polite"
            aria-label={`${view.paid} ${COPY.paidOf(view.goal)}`}
          >
            <span className="t-display text-[length:clamp(5rem,3.5rem+9vw,8.5rem)] leading-[0.8]">{view.paid}</span>
            <span className="t-display text-display-s">{COPY.paidOf(view.goal)}</span>
          </p>

          <div
            aria-hidden="true"
            className="mt-6 grid gap-1.5"
            style={{ gridTemplateColumns: `repeat(${view.goal}, minmax(0, 1fr))` }}
          >
            {segments.map((on, i) => (
              <span
                key={i}
                className={cn(
                  "h-2.5 transition-colors duration-[--dur]",
                  on ? "bg-[--accent-solid]" : "bg-[rgb(var(--rgb-espresso-deep)/0.16)]",
                )}
              />
            ))}
          </div>

          <p className="t-subheading mt-6 text-[--text]">
            {view.free ? COPY.free : COPY.earned(dollars(view.earned))}
          </p>
          <p className="mt-2 max-w-[44ch] font-body text-body text-[--text]">
            {view.free ? COPY.earned(dollars(view.earned)) : COPY.creditLine(dollars(perFriend), view.goal)}
          </p>
        </div>
      </div>

      <div className="shell-narrow flex flex-col gap-10 pb-10 pt-4 md:pb-12">
        {closed ? (
          <p className="t-body text-[--text-secondary]">{COPY.closed}</p>
        ) : (
          <>
            <div className="bg-[--surface-raised] px-5 py-6 sm:px-7 sm:py-7">
              <h3 className="t-label text-[--text]">{COPY.linkTitle}</h3>
              <p className="mt-3 break-all font-display text-[length:clamp(1.5rem,1.2rem+1.6vw,2.1rem)] font-medium leading-tight text-[--text]">
                {shown}
              </p>
              <CopyValue
                value={link}
                label={COPY.copyLink}
                copiedLabel="Link copied"
                share
                asUrl
                primary
                block
                className="mt-5"
              />
              <p className="mt-3 font-body text-body-s text-[--text-secondary]">{COPY.linkNote}</p>
            </div>

            <div>
              <h3 className="t-rule-label text-[--text-secondary]">{COPY.messageTitle}</h3>
              <p className="mt-3 bg-[--surface-raised] px-4 py-4 font-body text-body text-[--text] sm:px-5">{message}</p>
              <CopyValue value={message} label={COPY.copyMessage} copiedLabel="Text copied" share block className="mt-3" />
            </div>
          </>
        )}

        <div>
          <h3 className="t-rule-label text-[--text-secondary]">{COPY.friendsTitle}</h3>
          <p className="mt-3 font-body text-body text-[--text-secondary]">{COPY.friendsLine(view.booked, view.paid)}</p>
          {view.friends.length === 0 ? (
            <p className="t-body mt-5 text-[--text-secondary]">{COPY.friendsEmpty}</p>
          ) : (
            <ul className="mt-5 flex flex-col gap-1.5">
              {view.friends.map((f, i) => (
                <li key={i} className="flex items-center justify-between gap-4 bg-[--surface-raised] px-4 py-4">
                  <span className="min-w-0">
                    <span className="block truncate font-body text-body text-[--text]">{f.name}</span>
                    <span className="block font-body text-body-s text-[--text-secondary]">{f.week} week</span>
                  </span>
                  <span
                    className={cn(
                      "t-micro shrink-0 text-right",
                      // Paid is the one that counts: a paper chip, so it reads at a glance.
                      f.paid ? "bg-[--accent-solid] px-2.5 py-1.5 text-[--accent-contrast]" : "text-[--text]",
                    )}
                  >
                    {f.paid ? COPY.paid : COPY.pending}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <h3 className="t-rule-label text-[--text-secondary]">{COPY.ownTitle}</h3>
          {view.own.booked && view.own.week ? (
            <p className="mt-3 font-body text-body text-[--text]">{COPY.ownBooked(view.own.week, view.own.paidInFull)}</p>
          ) : (
            <>
              <p className="mt-3 font-body text-body text-[--text]">{COPY.ownNotBooked}</p>
              {!closed && (
                <Button href={bookHref} variant="secondary" size="md" className="mt-4">
                  {COPY.ownBook}
                </Button>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
