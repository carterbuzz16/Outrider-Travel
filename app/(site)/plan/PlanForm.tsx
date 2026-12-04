"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Button, Field, Input, Textarea } from "@/components/ui";
import { captureFirstTouch, firstTouchContext } from "@/components/ui/useWaitlistSignup";
import { HONEYPOT_FIELD, HONEYPOT_STYLE, honeypotValue } from "@/lib/honeypot";
import { pixelEvent } from "@/lib/meta-pixel";
import { formatUsPhone } from "@/lib/phone";
import {
  DESTINATIONS_MAX,
  EMPTY_TRIP_REQUEST,
  GROUP_SIZES,
  NOTES_MAX,
  TEXT_MAX,
  TRIP_REQUEST_ERRORS,
  firstErrorField,
  normalizeLeadPhone,
  validateTripRequest,
  type TripRequestErrors,
  type TripRequestField,
  type TripRequestInput,
} from "@/lib/trip-request";
import Tiles from "./Tiles";
import { submitTripRequest } from "./actions";

/**
 * "Plan your trip": the custom trip request, on one screen and one Send
 * (4 December 2026). Most visitors arrive from Instagram, on a phone, in the
 * app's own browser, and the only thing Carter needs to start is a number to
 * text. So: where, when, how many and who, all optional and all free text but
 * the one-tap size, then name, phone and email, which are required. No
 * account, no steps, no date pickers.
 *
 * Inline validation without nagging, as the ambassador form does it: a field
 * is checked when it is left with something in it, the whole form on Send,
 * and a field already showing an error re-checks as it is typed in. The rules
 * are lib/trip-request.ts, the same ones the server action applies.
 *
 * Send stays disabled until the page has hydrated. Before that the browser
 * would submit the form itself, and the method is POST so that even then
 * nobody's name and number end up in an address bar, a log or the pixel's page
 * view.
 */
export default function PlanForm({
  initial,
  idea,
  sourcePath,
  responseTime,
  nextSteps,
}: {
  initial: Partial<TripRequestInput>;
  /** The trip idea a "Plan this trip" link carried. */
  idea: { slug: string; name: string } | null;
  /** The page the visitor clicked through from, recorded with the request. */
  sourcePath: string;
  /** CONTACT.responseTime: the one promise about when we answer. */
  responseTime: string;
  /** What happens after Send (PLANNING_STEPS in lib/custom-trips.ts, the written ones). */
  nextSteps: { title: string; body: string }[];
}) {
  const [values, setValues] = useState<TripRequestInput>({ ...EMPTY_TRIP_REQUEST, ...initial });
  const [errors, setErrors] = useState<TripRequestErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [sent, setSent] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const receivedRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // The campaign tags, in case this page was the landing page.
    captureFirstTouch();
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!sent) return;
    receivedRef.current?.focus({ preventScroll: true });
    // The thanks replaces a tall form; bring its top into view.
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    receivedRef.current?.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" });
  }, [sent]);

  function focusField(field: TripRequestField) {
    const target = formRef.current?.elements.namedItem(field);
    // A radio group shares one name, so that lookup returns the group.
    const element = target instanceof RadioNodeList ? target[0] : target;
    if (!(element instanceof HTMLElement)) return;
    element.focus({ preventScroll: true });
    // Centered rather than left to focus(), which leaves a field above the
    // screen tucked under the fixed nav, or not scrolled to at all.
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    element.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
  }

  /** Re-checks only the fields already showing an error, against the new answers. */
  function recheck(current: TripRequestErrors, next: TripRequestInput): TripRequestErrors {
    const shown = Object.keys(current) as TripRequestField[];
    if (shown.length === 0) return current;
    const checked = validateTripRequest(next);
    const out: TripRequestErrors = {};
    for (const field of shown) {
      const error = checked.ok ? undefined : checked.errors[field];
      if (error) out[field] = error;
    }
    return out;
  }

  function update(field: TripRequestField, value: string) {
    const next = { ...values, [field]: value };
    setValues(next);
    setErrors((current) => recheck(current, next));
  }

  function checkOnLeave(field: TripRequestField) {
    if (!values[field].trim()) return;
    const checked = validateTripRequest(values);
    setErrors((current) => {
      const error = checked.ok ? undefined : checked.errors[field];
      const rest = { ...current };
      delete rest[field];
      return error ? { ...rest, [field]: error } : rest;
    });
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    // Read before the await: React clears currentTarget once the handler yields.
    const website = honeypotValue(event.currentTarget);

    setFormError(null);
    const checked = validateTripRequest(values);
    if (!checked.ok) {
      showErrors(checked.errors);
      return;
    }

    setBusy(true);
    setErrors({});
    try {
      const result = await submitTripRequest(
        values,
        { ...firstTouchContext(), sourcePath, idea: idea?.slug },
        website,
      );
      if (result.ok) {
        setSent(true);
        // The same consent rules as every other event (lib/meta-pixel.ts).
        pixelEvent("Lead");
      } else if (result.fieldErrors) {
        showErrors(result.fieldErrors);
      } else {
        setFormError(result.message);
      }
    } catch {
      // The action returns its failures rather than throwing, so reaching here
      // means the request itself never completed (a dropped connection).
      setFormError(TRIP_REQUEST_ERRORS.failed);
    } finally {
      setBusy(false);
    }
  }

  function showErrors(all: TripRequestErrors) {
    setErrors(all);
    const field = firstErrorField(all);
    if (field) focusField(field);
  }

  if (sent) {
    const phone = normalizeLeadPhone(values.phone);
    return (
      <div ref={receivedRef} tabIndex={-1} role="status" className="scroll-mt-28 focus:outline-none">
        {/* The waitlist's seal (globals.css), inking in. Pure CSS, so it simply
            appears under reduced motion. */}
        <svg viewBox="0 0 48 48" className="h-12 w-12 text-[--accent]" aria-hidden="true">
          <circle cx="24" cy="24" r="22" fill="none" stroke="currentColor" strokeWidth="1.25" className="waitlist-seal-ring" />
          <path
            d="M15 24.5 L21.5 31 L33 18"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="square"
            className="waitlist-seal-tick"
          />
        </svg>
        <p className="m-0 mt-6 font-display text-display-m font-medium leading-[1.1] tracking-title text-[--text]">
          We have your trip.
        </p>
        <p className="m-0 mt-3 font-body text-lede text-[--text-secondary]">
          {responseTime} Expect a text from us{phone ? ` at ${formatUsPhone(phone)}` : ""}.
        </p>
        {nextSteps.length > 0 && (
          <ol className="m-0 mt-10 flex list-none flex-col gap-5 p-0">
            {nextSteps.map(({ title, body }, index) => (
              <li key={title} className="flex gap-5">
                <span className="font-display text-display-s font-medium tabular-nums tracking-title text-[--text-muted]">
                  {index + 1}
                </span>
                <span>
                  <span className="block font-display text-lede font-medium text-[--text]">{title}</span>
                  <span className="mt-1 block font-body text-body text-[--text-secondary]">{body}</span>
                </span>
              </li>
            ))}
          </ol>
        )}
        <p className="m-0 mt-10 font-body text-body text-[--text-secondary]">
          While you wait, see{" "}
          <Link href="/trips" className="text-[--text] underline decoration-1 underline-offset-4 hover:text-[--accent]">
            our club trips
          </Link>
          .
        </p>
      </div>
    );
  }

  return (
    <form
      ref={formRef}
      method="post"
      onSubmit={onSubmit}
      noValidate
      className="relative flex flex-col gap-7"
      aria-label="Your trip request"
    >
      {idea && (
        <p className="m-0 font-body text-body-s text-[--text-secondary]">
          Starting from{" "}
          <Link href={`/ideas/${idea.slug}`} className="text-[--text] underline decoration-1 underline-offset-4">
            {idea.name}
          </Link>
          . Change anything.
        </p>
      )}

      <div className="grid gap-7 sm:grid-cols-2 sm:gap-6">
        <Field label="Where to?" hint="A place, a few, or not sure yet" error={errors.destinations}>
          {(p) => (
            <Input
              {...p}
              name="destinations"
              value={values.destinations}
              onChange={(e) => update("destinations", e.target.value)}
              onBlur={() => checkOnLeave("destinations")}
              autoComplete="off"
              maxLength={DESTINATIONS_MAX}
              disabled={busy}
            />
          )}
        </Field>
        <Field label="When?" hint="Rough is fine, like spring break 2027" error={errors.dates}>
          {(p) => (
            <Input
              {...p}
              name="dates"
              value={values.dates}
              onChange={(e) => update("dates", e.target.value)}
              onBlur={() => checkOnLeave("dates")}
              autoComplete="off"
              maxLength={TEXT_MAX}
              disabled={busy}
            />
          )}
        </Field>
      </div>

      <Tiles
        name="groupSize"
        legend="How many of you?"
        options={GROUP_SIZES}
        checked={(v) => values.groupSize === v}
        onToggle={(v) => update("groupSize", v)}
        error={errors.groupSize}
        disabled={busy}
        className="grid-cols-3 sm:grid-cols-5"
        tileClassName="tabular-nums"
      />

      <Field label="Your group" hint="School and chapter, a club or a company" error={errors.organization}>
        {(p) => (
          <Input
            {...p}
            name="organization"
            value={values.organization}
            onChange={(e) => update("organization", e.target.value)}
            onBlur={() => checkOnLeave("organization")}
            autoComplete="organization"
            maxLength={TEXT_MAX}
            disabled={busy}
          />
        )}
      </Field>

      <div className="grid gap-7 sm:grid-cols-2 sm:gap-6">
        <Field label="Your name" required error={errors.name} className="sm:col-span-2">
          {(p) => (
            <Input
              {...p}
              name="name"
              value={values.name}
              onChange={(e) => update("name", e.target.value)}
              onBlur={() => checkOnLeave("name")}
              autoComplete="name"
              autoCapitalize="words"
              maxLength={TEXT_MAX}
              disabled={busy}
              required
            />
          )}
        </Field>
        <Field label="Phone" required hint="We'll text you here" error={errors.phone}>
          {(p) => (
            <Input
              {...p}
              name="phone"
              type="tel"
              inputMode="tel"
              value={values.phone}
              onChange={(e) => update("phone", e.target.value)}
              onBlur={() => checkOnLeave("phone")}
              autoComplete="tel"
              maxLength={30}
              disabled={busy}
              required
            />
          )}
        </Field>
        <Field label="Email" required error={errors.email}>
          {(p) => (
            <Input
              {...p}
              name="email"
              type="email"
              inputMode="email"
              value={values.email}
              onChange={(e) => update("email", e.target.value)}
              onBlur={() => checkOnLeave("email")}
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={254}
              disabled={busy}
              required
            />
          )}
        </Field>
      </div>

      <Field label="Anything else?" hint="Optional" error={errors.notes}>
        {(p) => (
          <Textarea
            {...p}
            name="notes"
            rows={3}
            value={values.notes}
            onChange={(e) => update("notes", e.target.value)}
            onBlur={() => checkOnLeave("notes")}
            maxLength={NOTES_MAX}
            disabled={busy}
            className="min-h-[6rem]"
          />
        )}
      </Field>

      {/* The bot trap (lib/honeypot.ts). Uncontrolled, read off the form at
          submit, and after the fields so nothing that focuses "the first
          input" lands in it. */}
      <input
        type="text"
        name={HONEYPOT_FIELD}
        defaultValue=""
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        style={HONEYPOT_STYLE}
      />

      <div className="flex flex-col gap-4">
        {formError && (
          <p role="alert" className="m-0 font-body text-body-s text-[--flag-ink]">
            {formError}
          </p>
        )}
        <Button
          type="submit"
          variant="primary"
          size="lg"
          block
          disabled={busy || !hydrated}
          aria-busy={busy || undefined}
          className="sm:w-auto sm:min-w-[16rem] sm:self-start"
        >
          {busy ? "Sending" : "Send to Outrider"}
        </Button>
      </div>
    </form>
  );
}
