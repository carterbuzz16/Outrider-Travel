/*
 * The custom-trip content (1 December 2026): trip ideas, the /plan use-case
 * pages and the facts they share. Every link they build must land on a real
 * answer in the form, every reference must resolve, and the copy must keep the
 * house rules (no middots, no exclamation points, no emoji, none of the banned
 * words, no competitors).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { TRIP_IDEAS, tripIdeaBySlug } from "@/lib/trip-ideas";
import { USE_CASES, findUseCase } from "@/lib/use-cases";
import * as CUSTOM_TRIPS from "@/lib/custom-trips";
import { IDEA_SLUG, isGroupType, isVibe, parsePlanPrefill, planHref } from "@/lib/trip-request";

test("idea slugs are unique, valid and resolve", () => {
  const slugs = TRIP_IDEAS.map((idea) => idea.slug);
  assert.equal(new Set(slugs).size, slugs.length);
  for (const slug of slugs) {
    assert.ok(IDEA_SLUG.test(slug) && slug.length <= 60, slug);
    assert.equal(tripIdeaBySlug(slug)?.slug, slug);
  }
  assert.ok(TRIP_IDEAS.length >= 8, "at least eight ideas");
});

test("every idea's vibes and group types are real form answers", () => {
  for (const idea of TRIP_IDEAS) {
    assert.ok(idea.vibes.length > 0 && idea.vibes.every(isVibe), idea.slug);
    assert.ok(idea.groupTypes.length > 0 && idea.groupTypes.every(isGroupType), idea.slug);
    // The clubs are not ideas: they have their own pages.
    assert.doesNotMatch(`${idea.place} ${idea.destination}`, /telluride|punta cana|miches/i, idea.slug);
    // Prices only from Carter. None are given yet.
    assert.equal(idea.fromPrice, null, idea.slug);
    if (idea.image) assert.match(idea.image.src, /^\/images\/people\//, idea.slug);
  }
});

test("every idea's Plan this trip link round-trips through the form's prefill", () => {
  for (const idea of TRIP_IDEAS) {
    const url = new URL(planHref({ idea: idea.slug, vibes: idea.vibes }), "https://www.outrider.travel");
    assert.equal(url.pathname, "/plan");
    const prefill = parsePlanPrefill(Object.fromEntries(url.searchParams));
    assert.equal(prefill.idea, idea.slug);
    assert.deepEqual([...(prefill.vibes ?? [])].sort(), [...idea.vibes].sort());
  }
});

test("use cases: the six pages, valid prefill, ideas that resolve", () => {
  assert.deepEqual(
    USE_CASES.map((useCase) => useCase.slug),
    ["fraternity-trips", "sorority-trips", "formals", "friend-group-trips", "senior-trips", "spring-break"],
  );
  for (const useCase of USE_CASES) {
    assert.equal(findUseCase(useCase.slug), useCase);
    if (useCase.groupType !== null) assert.ok(isGroupType(useCase.groupType), useCase.slug);
    const url = new URL(planHref({ groupType: useCase.groupType ?? undefined, vibes: useCase.vibes }), "https://x.test");
    const prefill = parsePlanPrefill(Object.fromEntries(url.searchParams));
    assert.equal(prefill.groupType, useCase.groupType ?? undefined, useCase.slug);
    assert.deepEqual(prefill.vibes, useCase.vibes, useCase.slug);
    assert.ok(useCase.ideas.length > 0, useCase.slug);
    for (const slug of useCase.ideas) assert.ok(tripIdeaBySlug(slug), `${useCase.slug} -> ${slug}`);
  }
});

test("titles and descriptions fit a search result and are unique", () => {
  const titles = new Set<string>();
  const descriptions = new Set<string>();
  for (const useCase of USE_CASES) {
    // The layout adds " | Outrider" (11 characters); the whole title stays under 60.
    assert.ok(useCase.title.length + 11 <= 60, `${useCase.slug} title: ${useCase.title.length}`);
    assert.ok(useCase.description.length <= 160, `${useCase.slug} description: ${useCase.description.length}`);
    titles.add(useCase.title);
    descriptions.add(useCase.description);
  }
  for (const idea of TRIP_IDEAS) {
    assert.ok(idea.name.length + 11 <= 60, idea.slug);
    // The summary is the idea page's description.
    assert.ok(idea.summary.length <= 160, `${idea.slug} summary: ${idea.summary.length}`);
    titles.add(idea.name);
    descriptions.add(idea.summary);
  }
  assert.equal(titles.size, USE_CASES.length + TRIP_IDEAS.length);
  assert.equal(descriptions.size, USE_CASES.length + TRIP_IDEAS.length);
});

test("each use case opens with an answer that names Outrider", () => {
  for (const useCase of USE_CASES) {
    assert.match(useCase.answer, /^Outrider /, useCase.slug);
    assert.match(useCase.description, /Outrider/, useCase.slug);
  }
});

test("the spring break page sends groups to the Beach Club, all-inclusive", () => {
  const spring = findUseCase("spring-break");
  assert.ok(spring);
  assert.match(spring.answer, /Outrider Beach Club/);
  assert.match(spring.answer, /all-inclusive/);
  // Drinks stay unsaid on spring break until counsel answers (AGENTS.md).
  assert.doesNotMatch(JSON.stringify(spring), /drink|alcohol|bar\b|cocktail|open bar/i);
});

/*
 * The house rules, checked on the copy itself (the exported data, not the
 * source, so TypeScript's own "!" never trips them). The banned words are the
 * list at the top of lib/site-content.ts plus the brief's own.
 */
const COPY = JSON.stringify([TRIP_IDEAS, USE_CASES, CUSTOM_TRIPS]);
const BANNED = [
  "curated",
  "seamless",
  "elevate",
  "crafted",
  "journey",
  "unlock",
  "designed to",
  "ensures",
  "it's not just",
  "bespoke",
  "unforgettable",
];
const COMPETITORS = ["powdaze", "studentcity", "student city", "contiki", "campus vacations", "breakfrenzy", "inter-campus"];

test("no middots, exclamation points or emoji in the copy", () => {
  assert.ok(!COPY.includes("·"), "middot");
  assert.ok(!COPY.includes("!"), "exclamation point");
  assert.doesNotMatch(COPY, /\p{Extended_Pictographic}/u, "emoji");
  assert.ok(!COPY.includes("—"), "em dash");
});

test("none of the banned words, and no competitors", () => {
  const lower = COPY.toLowerCase();
  for (const word of BANNED) {
    const pattern = new RegExp(`\\b${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`);
    assert.doesNotMatch(lower, pattern, word);
  }
  for (const name of COMPETITORS) assert.ok(!lower.includes(name), name);
});

test("unwritten facts are null, never placeholder text", () => {
  assert.doesNotMatch(COPY, /\bTODO\b|lorem|\[insert|tbd\b/i);
});
