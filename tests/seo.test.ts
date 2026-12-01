/*
 * AI search and classic SEO (1 December 2026): robots.txt names the answer
 * engines without opening the private pages to them, and llms.txt says only
 * what the site already says.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import robots from "../app/robots";
import { AI_AGENTS, PRIVATE_PATHS } from "@/lib/crawlers";
import { llmsFullText, llmsText } from "@/lib/llms";
import { USE_CASES } from "@/lib/use-cases";
import { TRIP_IDEAS } from "@/lib/trip-ideas";
import { CUSTOM_TRIP_FAQ } from "@/lib/custom-trips";

test("robots names every agent the brief asked for (tokens match case-insensitively)", () => {
  const asked = [
    "OAI-SearchBot",
    "ChatGPT-User",
    "GPTBot",
    "ClaudeBot",
    "Claude-User",
    "Claude-SearchBot",
    "PerplexityBot",
    "Google-Extended",
    "Applebot-Extended",
    "Bingbot",
  ];
  const named = AI_AGENTS.map((agent) => agent.toLowerCase());
  for (const agent of asked) assert.ok(named.includes(agent.toLowerCase()), agent);
  assert.equal(new Set(named).size, named.length, "no agent twice");
});

test("every group carries the private paths: a named bot ignores the * group (RFC 9309 2.2.1)", () => {
  const { rules } = robots();
  const groups = Array.isArray(rules) ? rules : [rules];
  assert.ok(groups.length >= 2);
  for (const group of groups) {
    assert.deepEqual(group.disallow, PRIVATE_PATHS, String(group.userAgent));
    assert.equal(group.allow, "/");
  }
  assert.ok(groups.some((group) => group.userAgent === "*"));
  for (const path of ["/admin", "/bookings", "/api", "/ambassador/dashboard", "/login"]) {
    assert.ok(PRIVATE_PATHS.includes(path), path);
  }
});

const INPUT = {
  siteUrl: "https://www.outrider.travel",
  ski: { dates: "Jan 4–8, 2027", priceFrom: 1700 },
  spring: { dates: "Mar 8–12, 2027 or Mar 15–19, 2027", priceFrom: 1200 },
};

test("llms.txt has the layout, the summary and a link to every key page", () => {
  const text = llmsText(INPUT);
  assert.ok(text.startsWith("# Outrider\n\n> Outrider plans group trips for college students."));
  for (const path of ["/plan", "/plan/how-it-works", "/ideas", "/telluride", "/spring-break", "/trips", "/ambassador", "/faq", "/llms-full.txt"]) {
    assert.ok(text.includes(`(https://www.outrider.travel${path})`), path);
  }
  for (const useCase of USE_CASES) assert.ok(text.includes(`/plan/${useCase.slug})`), useCase.slug);
});

test("llms.txt: all-inclusive beside the spring break price, and nothing when nothing is on sale", () => {
  const text = llmsText(INPUT);
  assert.match(text, /From \$1,200 per person, all-inclusive\./);
  assert.match(text, /From \$1,700 per person\./);
  assert.match(text, /private rides from Montrose/);
  const closed = llmsText({ ...INPUT, ski: { dates: null, priceFrom: null }, spring: { dates: null, priceFrom: null } });
  assert.ok(!/\$\d/.test(closed.split("## Club trips")[1].split("## Ambassadors")[0]));
});

test("llms-full.txt carries every idea and only written answers", () => {
  const text = llmsFullText(INPUT);
  for (const idea of TRIP_IDEAS) assert.ok(text.includes(`/ideas/${idea.slug}`), idea.slug);
  for (const item of CUSTOM_TRIP_FAQ) {
    assert.equal(text.includes(item.q), item.a !== null, item.q);
  }
});

test("neither file says anything the brand rules forbid", () => {
  for (const text of [llmsText(INPUT), llmsFullText(INPUT)]) {
    assert.ok(!text.includes("·"), "no middots");
    assert.ok(!text.includes("!"), "no exclamation points");
    assert.ok(!/\bTODO\b|\bnull\b|undefined/.test(text), "no placeholders");
    for (const word of ["curated", "bespoke", "unforgettable", "seamless", "journey"]) {
      assert.ok(!text.toLowerCase().includes(word), word);
    }
    assert.ok(!/alcohol|cocktail|open bar|drinks/i.test(text), "drinks stay unsaid");
  }
});

test("trip markup names a departure the way a person says it", async () => {
  const { spokenRange } = await import("@/components/ui/StructuredData");
  assert.equal(spokenRange("2027-03-08", "2027-03-12"), "March 8 to 12, 2027");
  assert.equal(spokenRange("2027-02-28", "2027-03-03"), "February 28 to March 3, 2027");
  assert.equal(spokenRange("2026-12-30", "2027-01-03"), "December 30, 2026 to January 3, 2027");
});
