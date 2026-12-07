import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Alert } from "@/components/ui";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  getPortalAccess,
  listToolkit,
  loadAnnouncement,
  loadPortalSnapshot,
  loadSpringBreakView,
} from "@/lib/ambassador-portal";
import {
  SPRING_BREAK_2027,
  TELLURIDE_2026,
  programClosed,
  referralPath,
  type AmbassadorProgram,
} from "@/lib/ambassador-program";
import { shareLinkPath } from "@/lib/referral-cookie";
import { AMBASSADOR_PORTAL } from "@/lib/site-content";
import { SPRING_BREAK_DATES_CONFIRMED } from "@/lib/signup-deadline";
import { agreedAtFor, type PortalAmbassador } from "@/lib/ambassador-rules";
import { isTestTrip } from "@/lib/booking-window";
import { getAppUrl } from "@/lib/site-url";
import AnnouncementBar from "./AnnouncementBar";
import type { ProgramFacts } from "./LiveDashboard";
import { Agreement, DashboardBody, NotAmbassador, programFacts, type ProgramScreen } from "./parts";
import SpringBreak from "./SpringBreak";
import TripTabs from "./TripTabs";

export const metadata: Metadata = { title: "Dashboard" };

// One person's numbers, read per request from their session.
export const dynamic = "force-dynamic";

/*
 * /ambassador/dashboard (29 October 2026). Who sees what is decided once, on
 * the server, from the session (lib/ambassador-portal.ts, getPortalAccess):
 *
 *   signed out          to /login, and back here after the emailed code;
 *   not an ambassador   a polite page that points at the application;
 *   then, per program:
 *     not yet agreed    the agreement, and nothing else of that program;
 *     agreed            its dashboard.
 *
 * Laid out for a phone first, since most arrive from a text: the count, then
 * the link to share, then friends, rewards, the leaderboard and the toolkit.
 *
 * Two programs at once (3 November 2026). One code sells both Telluride and
 * spring break. Until 2 December 2026 a switch at the top moved between them,
 * and spring break sat behind an agreement of its own.
 *
 * Spring break first, for everyone (Carter, 2 December 2026: "no terms to
 * accept, no sign-up step"; "Spring Break is the thing that people need to see
 * now. Ski is kind of already done"). Two tabs, Spring break and Ski (TripTabs).
 * Spring break (SpringBreak.tsx) is the share link, a text to send, the count,
 * friends and their own trip, loaded for every ambassador with the portal whether
 * or not they ever agreed to anything, all in the Beach Club's orange. Ski is
 * Telluride's dashboard exactly as it was, its agreement included, until it has
 * closed and they never agreed to it, when the page is spring break alone.
 * ?program= still names Telluride's panel and nothing else.
 */

const ERRORS: Readonly<Record<string, string>> = {
  agree: "Tick the box to agree, then continue.",
  save: "That didn't save. Try again in a moment.",
  busy: "That's a lot of changes at once. Try again in a few minutes.",
  not_yet: "The free trip opens once your count reaches the goal.",
  trip: "Pick December or January.",
};
const DONE: Readonly<Record<string, string>> = {
  picked: "Got it. We'll be in touch about your free trip.",
};

export default async function AmbassadorDashboard(props: { searchParams: Promise<Record<string, string | undefined>> }) {
  const access = await getPortalAccess();
  if (access.kind === "signed-out") redirect(`/login?next=${encodeURIComponent("/ambassador/dashboard")}`);
  if (access.kind === "not-ambassador") return <NotAmbassador email={access.email} />;

  const { ambassador } = access;
  const params = await props.searchParams;
  const error = (params.error && ERRORS[params.error]) || null;
  const done = (params.done && DONE[params.done]) || null;

  const programs = programsOnPortal(ambassador);
  const selected = programs.find((p) => p.id === params.program) ?? programs[0];
  const agreed = programs.filter((p) => agreedAtFor(ambassador, p));
  const springBreakOpen = SPRING_BREAK_DATES_CONFIRMED;

  // Nothing of Telluride is loaded until it is agreed to. Spring break needs no
  // agreement, so its own numbers always are, once it is on sale.
  const [snapshot, announcement, toolkit, departures, springBreak] = await Promise.all([
    agreed.length > 0 ? loadPortalSnapshot(ambassador) : null,
    agreed.length > 0 || springBreakOpen ? loadAnnouncement() : null,
    agreed.some((p) => p.graphics) ? listToolkit(ambassador.school) : [],
    Promise.all(agreed.map(loadDepartures)),
    springBreakOpen ? loadSpringBreakView(ambassador.code) : null,
  ]);

  const telluridePending = agreed.length > 0 && !snapshot;
  const tellurideFailed = (
    <main className="shell-narrow py-16">
      <Alert tone="warning" title="Your numbers didn't load">
        Reload in a minute. If it keeps happening, message us in the GroupMe.
      </Alert>
    </main>
  );

  const link = `${getAppUrl()}${shareLinkPath(ambassador.code)}`;
  const script = AMBASSADOR_PORTAL.scripts[SPRING_BREAK_2027.id]?.[0]?.body ?? "{link}";
  const spring = !springBreakOpen ? null : springBreak ? (
    <SpringBreak
      initial={springBreak}
      link={link}
      message={script.replaceAll("{link}", link).replaceAll("{code}", ambassador.code)}
      perFriend={SPRING_BREAK_2027.perFriendCredit}
      closed={programClosed(SPRING_BREAK_2027)}
      bookHref="/bookings/new?line=spring-break"
    />
  ) : (
    <div className="shell-narrow pt-8">
      <Alert tone="warning" title="Your spring break numbers didn't load">
        Reload in a minute. If it keeps happening, message us in the GroupMe.
      </Alert>
    </div>
  );

  const springPage = spring && (
    <main className="pb-12">
      {announcement && <AnnouncementBar id={announcement.createdAt} body={announcement.body} tone="beach-club" />}
      {spring}
    </main>
  );

  // Telluride has closed and they never agreed to it: spring break is the page,
  // with nothing to switch to.
  if (programs.length === 0) return <div className="scheme-beach-club scheme-paint">{springPage}</div>;
  if (telluridePending && !springPage) return tellurideFailed;

  const screens = programs.map((program): ProgramScreen => {
    const agreedAt = agreedAtFor(ambassador, program);
    const view = snapshot?.programs[program.id];
    if (!agreedAt || !view) {
      return {
        kind: "agreement",
        program,
        agreement: <Agreement program={program} error={program.id === selected.id ? error : null} />,
      };
    }
    return {
      kind: "dashboard",
      program,
      view,
      facts: programFacts(program, departures[agreed.indexOf(program)]),
      toolkit: program.graphics ? toolkit : [],
      url: `${getAppUrl()}${referralPath(ambassador.code, program)}`,
      agreedAt,
    };
  });

  const ski = telluridePending ? (
    tellurideFailed
  ) : (
    <DashboardBody
      screens={screens}
      selected={selected.id}
      announcement={announcement}
      // An agreement shows its own error beside its form.
      error={agreedAtFor(ambassador, selected) ? error : null}
      done={done}
    />
  );
  if (!springPage) return ski;

  // Opens on spring break; Telluride's own links and action results open Ski.
  const opensOnSki = params.trip === "ski" || Boolean(params.program || params.error || params.done);
  return <TripTabs initial={opensOnSki ? "ski" : "spring"} spring={springPage} ski={ski} />;
}

/**
 * The programs under the Ski tab: Telluride, unless it has closed and they
 * never agreed to it, since nobody should be asked to sign up to a program that
 * has finished. Spring break is never here: it has its own tab, with no
 * agreement (2 December 2026). While spring break is off sale Telluride is the
 * floor, so the page is never empty.
 */
function programsOnPortal(ambassador: PortalAmbassador): AmbassadorProgram[] {
  const telluride = !programClosed(TELLURIDE_2026) || Boolean(agreedAtFor(ambassador, TELLURIDE_2026));
  return telluride || !SPRING_BREAK_DATES_CONFIRMED ? [TELLURIDE_2026] : [];
}

/** The program's departures that are on sale, for the free-trip pick. */
async function loadDepartures(program: AmbassadorProgram): Promise<ProgramFacts["departures"]> {
  const starts = Object.keys(program.departures);
  const { data, error } = await createAdminClient()
    .from("trips")
    .select("id, name, start_date")
    .eq("status", "published")
    .in("start_date", starts)
    .order("start_date");
  if (error) {
    console.error(`ambassador dashboard: departures: ${error.code} ${error.message}`);
    return [];
  }
  return (data ?? [])
    .filter((t) => !isTestTrip(t.name))
    .map((t) => {
      const d = program.departures[t.start_date];
      return { tripId: t.id, label: d.label, dates: d.dates, countByLabel: d.countByLabel };
    });
}
