"use client";

import { useEffect, useState } from "react";
import { cn } from "@/components/ui";

/*
 * Spring break or Ski, at the top of the dashboard (Carter, 2 December 2026:
 * "Spring Break is the thing that people need to see now. Ski is kind of already
 * done"). It opens on spring break: the light page with the Beach Club's orange
 * as accents, no blue and no espresso (.scheme-beach-club, app/globals.css).
 * Ski is the Telluride dashboard as it was, one tap away, in its own colors.
 *
 * Both are rendered by the server, so the switch is instant; the open one is in
 * the address (?trip=ski), so a refresh lands on it. A link to one of Ski's own
 * tabs (#friends, #rankings, #toolkit) opens Ski.
 */

export type Trip = "spring" | "ski";

const SKI_HASHES = ["#friends", "#rankings", "#toolkit"];

/** --color-paper: the phone's own bar matches the page, by night too (no espresso). */
const BEACH_CLUB_BAR = "#f2efea";

export default function TripTabs({
  initial,
  spring,
  ski,
}: {
  initial: Trip;
  /** Server-rendered: the spring break dashboard. */
  spring: React.ReactNode;
  /** Server-rendered: Telluride's dashboard, or its agreement. */
  ski: React.ReactNode;
}) {
  const [trip, setTrip] = useState<Trip>(initial);

  useEffect(() => setTrip(initial), [initial]);
  useEffect(() => {
    if (SKI_HASHES.includes(window.location.hash)) setTrip("ski");
  }, []);

  // The browser's bar (theme-color) is the layout's paper, or espresso by night.
  // On spring break it stays paper, and goes back for Ski or on the way out.
  useEffect(() => {
    if (trip !== "spring") return;
    const metas = [...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')];
    const before = metas.map((m) => m.content);
    metas.forEach((m) => (m.content = BEACH_CLUB_BAR));
    return () => metas.forEach((m, i) => (m.content = before[i]));
  }, [trip]);

  function choose(next: Trip) {
    setTrip(next);
    const url = new URL(window.location.href);
    if (next === "ski") url.searchParams.set("trip", "ski");
    else {
      url.searchParams.delete("trip");
      url.hash = "";
    }
    window.history.replaceState(null, "", url);
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  const beach = trip === "spring";
  return (
    <div className={cn(beach && "scheme-beach-club scheme-paint")}>
      <div className="shell-narrow pb-1 pt-2 md:pt-4">
        <div role="group" aria-label="Trip" className="grid grid-cols-2 gap-1.5">
          {(
            [
              ["spring", "Spring break"],
              ["ski", "Ski"],
            ] as const
          ).map(([id, label]) => {
            const on = trip === id;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={on}
                onClick={() => choose(id)}
                className={cn(
                  "t-label min-h-11 px-2 transition-[background-color,transform] duration-fast active:scale-[0.98]",
                  beach
                    ? on
                      ? "bg-[--accent-solid] text-[--accent-contrast]"
                      : "border border-[--control-rule] text-[--text] hover:bg-[--surface-raised]"
                    : on
                      ? "scheme-emphasis scheme-paint"
                      : "bg-[--surface-raised] text-[--text-secondary] hover:text-[--text]",
                )}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>
      <div hidden={!beach}>{spring}</div>
      <div hidden={beach}>{ski}</div>
    </div>
  );
}
