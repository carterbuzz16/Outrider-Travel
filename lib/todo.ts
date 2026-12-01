/**
 * Placeholder copy (1 December 2026). The custom-trip pages were built before
 * the team had written every fact they need: the planning fee, what a custom
 * trip includes, timelines. Rather than invent any of it (AGENTS.md: no
 * invented prices, partners, reviews or stats), a fact only Carter can supply
 * is `null` in its content file, with a `TODO(carter):` comment beside it
 * saying what goes there.
 *
 * Where a page would show that fact, it renders <Todo> instead
 * (components/ui/Todo.tsx): a dashed marker in development and on Vercel
 * previews, so the gaps are easy to see and fill, and nothing at all on the
 * live site, so a visitor never reads "TODO". FAQ answers that are still null
 * are dropped from the page and from its FAQPage markup the same way.
 *
 * `grep -rn "TODO(carter)" lib app components` lists everything still to supply.
 */

/** Read at build time on Vercel (VERCEL_ENV is "production", "preview" or "development"). */
export const SHOW_TODOS =
  (process.env.VERCEL_ENV ?? (process.env.NODE_ENV === "production" ? "production" : "development")) !== "production";

/** Copy that may not be written yet: null until Carter supplies it. */
export type Pending<T> = T | null;

/** The items that are written, for anything a visitor or a crawler reads. */
export function written<T>(items: ReadonlyArray<T | null>): T[] {
  return items.filter((item): item is T => item !== null);
}
