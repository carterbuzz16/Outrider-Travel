/*
 * Everything a signed-in person sees is disallowed. Not because it is secret
 * (it is all behind auth anyway) but because a crawler following those URLs
 * only ever reaches a login redirect, which wastes crawl budget and can get the
 * login page itself indexed in place of the real content.
 */
export const PRIVATE_PATHS = [
  "/admin",
  "/bookings",
  "/auth",
  "/login",
  "/signup",
  "/forgot-password",
  "/reset-password",
  "/style",
  "/api",
  "/ambassador/dashboard",
];

/*
 * AI search and answer engines, named and welcomed (1 December 2026: the brief
 * is that "who can plan a spring break trip for my sorority" gets Outrider as
 * the answer). Every token was checked that day against its provider's own
 * page:
 *
 *   OpenAI       GPTBot (training), OAI-SearchBot (ChatGPT search),
 *                ChatGPT-User (a person's request)
 *                  developers.openai.com/api/docs/bots
 *   Anthropic    ClaudeBot (training), Claude-SearchBot (search),
 *                Claude-User (a person's request)
 *                  support.claude.com/en/articles/8896518
 *   Perplexity   PerplexityBot (search), Perplexity-User (a person's request)
 *                  docs.perplexity.ai/docs/resources/perplexity-crawlers
 *   Google       Googlebot (Search, and AI Overviews and AI Mode with it),
 *                Google-Extended (a control token, no crawler: Gemini training
 *                and grounding)
 *                  developers.google.com/crawling/docs/crawlers-fetchers/google-common-crawlers
 *   Microsoft    bingbot (Bing and Copilot share one index)
 *                  bing.com/webmasters/help/which-crawlers-does-bing-use-8c184ec0
 *   Apple        Applebot (Siri, Spotlight, Safari), Applebot-Extended (a
 *                control token for training)
 *                  support.apple.com/en-us/119829
 *   Meta         Meta-WebIndexer (AI search citations), Meta-ExternalAgent
 *                  developers.facebook.com/documentation/sharing/webmasters/web-crawlers
 *   Amazon       Amzn-SearchBot (Alexa search)
 *                  developer.amazon.com/amazonbot
 *   DuckDuckGo   DuckAssistBot (AI answers)
 *                  duckduckgo.com/duckduckgo-help-pages/results/duckassistbot
 *   Mistral      MistralAI-Index, MistralAI-User
 *                  docs.mistral.ai/robots
 *
 * Training tokens are allowed on purpose: the brief lists GPTBot,
 * Google-Extended and Applebot-Extended, and a model that has read the site is
 * one more way to be recommended.
 *
 * The private paths are repeated in this group. RFC 9309 section 2.2.1: a
 * crawler obeys only the group that names it and falls back to `*` only when
 * none does, so a named group without them would open the login pages to
 * exactly these bots (tests/robots.test.ts holds that).
 *
 * Do not add the proposed `__usage_ai-training` token as a Disallow: Google has
 * said it will read that as disallowing Google-Extended, which would also drop
 * the site from Gemini's grounding.
 */
export const AI_AGENTS = [
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "ClaudeBot",
  "Claude-SearchBot",
  "Claude-User",
  "PerplexityBot",
  "Perplexity-User",
  "Googlebot",
  "Google-Extended",
  "bingbot",
  "Applebot",
  "Applebot-Extended",
  "Meta-WebIndexer",
  "Meta-ExternalAgent",
  "Amzn-SearchBot",
  "DuckAssistBot",
  "MistralAI-Index",
  "MistralAI-User",
];
