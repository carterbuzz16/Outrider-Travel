/*
 * The custom-trip content (1 December 2026): trip ideas, the /plan use-case
 * pages and the facts they share. Every link they build must land on a real
 * answer in the form, every reference must resolve, and the copy must keep the
 * house rules (no middots, no exclamation points, no emoji, none of the banned
 * words, no competitors).
 */
import { test } from "node:test";
import { existsSync, readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { TRIP_IDEAS, tripIdeaBySlug } from "@/lib/trip-ideas";
import { USE_CASES, findUseCase } from "@/lib/use-cases";
import * as CUSTOM_TRIPS from "@/lib/custom-trips";
import { IDEA_SLUG, isGroupType, isVibe, parsePlanPrefill, planHref } from "@/lib/trip-request";

/** A JPEG's [width, height], from its start-of-frame marker. */
function jpegSize(path: string): [number, number] {
  const b = readFileSync(path);
  let i = 2;
  while (i < b.length) {
    if (b[i] !== 0xff) { i++; continue; }
    const marker = b[i + 1];
    const length = b.readUInt16BE(i + 2);
    // SOF0 to SOF15, except DHT (C4), JPG (C8) and DAC (CC).
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
    }
    i += 2 + length;
  }
  throw new Error(`${path}: no JPEG size found`);
}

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
    // Built out on 4 December 2026: every idea has its place's photograph, a
    // gallery and a day-by-day plan, each photo a real file with alt text.
    assert.ok(idea.image, `${idea.slug}: photograph`);
    for (const photo of [idea.image, ...idea.gallery]) {
      assert.match(photo.src, /^\/images\/(ideas|people)\/[a-z0-9-]+\.jpg$/, idea.slug);
      assert.ok(existsSync(`public${photo.src}`), `${idea.slug}: ${photo.src} is missing`);
      assert.ok(photo.alt.length > 20, `${idea.slug}: alt for ${photo.src}`);
      // The gallery draws each photo at its stated shape, so a wrong size
      // would stretch it. Read the real one from the file.
      assert.deepEqual(jpegSize(`public${photo.src}`), [photo.width, photo.height], `${idea.slug}: size of ${photo.src}`);
    }
    assert.ok(idea.gallery.length >= 2 && idea.gallery.length <= 3, `${idea.slug}: gallery`);
    assert.ok(idea.itinerary && idea.itinerary.length >= 3, `${idea.slug}: plan`);
    for (const day of idea.itinerary ?? []) assert.ok(day.title && day.plan.length > 20, `${idea.slug}: ${day.day}`);
  }
});

test("every idea's Plan this trip link round-trips through the form's prefill", () => {
  for (const idea of TRIP_IDEAS) {
    const url = new URL(planHref({ idea: idea.slug }), "https://www.outrider.travel");
    assert.equal(url.pathname, "/plan");
    const prefill = parsePlanPrefill(Object.fromEntries(url.searchParams));
    assert.equal(prefill.idea, idea.slug);
    for (const vibe of idea.vibes) assert.ok(isVibe(vibe), `${idea.slug}: ${vibe}`);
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
    // The form records which page the visitor clicked through from.
    const url = new URL(planHref({ from: `/plan/${useCase.slug}` }), "https://x.test");
    const prefill = parsePlanPrefill(Object.fromEntries(url.searchParams));
    assert.equal(prefill.from, `/plan/${useCase.slug}`, useCase.slug);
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
