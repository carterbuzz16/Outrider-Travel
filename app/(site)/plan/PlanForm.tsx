"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Button, Checkbox, Field, Input, Textarea } from "@/components/ui";
import { captureFirstTouch, firstTouchContext } from "@/components/ui/useWaitlistSignup";
import { HONEYPOT_FIELD, HONEYPOT_STYLE, honeypotValue } from "@/lib/honeypot";
import { pixelEvent } from "@/lib/meta-pixel";
import {
  BUDGETS,
  CONTACT_METHODS,
  EMPTY_TRIP_REQUEST,
  GROUP_SIZES,
  GROUP_TYPES,
  NOTES_MAX,
  ROLES,
  STEPS,
  TRIP_REQUEST_ERRORS,
  VIBES,
  firstStepWithErrors,
  stepErrors,
  validateTripRequest,
  type TripRequestErrors,
  type TripRequestField,
  type TripRequestInput,
} from "@/lib/trip-request";
import Tiles from "./Tiles";
import { submitTripRequest } from "./actions";

/**
 * "Plan your trip": the custom trip request, in three steps (the brief: "multi-
 * step if it improves completion; keep step 1 short"). Step one is three taps
 * and a word; the home page asks the same three questions inline and sends
 * them here, so a visitor who answered there opens on step two.
 *
 * Inline validation without nagging, as the ambassador form does it: a field is
 * checked when it is left with something in it, a step is checked on Continue,
 * and a field already showing an error re-checks as it is typed in. The rules
 * are lib/trip-request.ts, the same ones the server action applies. Only the
 * current step's fields are on the page; the answers live in state, so Back
 * loses nothing.
 */
export default function PlanForm({
  initial,
  initialStep = 0,
  idea,
  sourcePath,
  responseTime,
}: {
  initial: Partial<TripRequestInput>;
  initialStep?: number;
  /** The trip idea a "Plan this trip" link carried. */
  idea: { slug: string; name: string } | null;
  /** The page the form is on, recorded with the request. */
  sourcePath: string;
  /** CONTACT.responseTime: the one promise about when we answer. */
  responseTime: string;
}) {
  const [values, setValues] = useState<TripRequestInput>({ ...EMPTY_TRIP_REQUEST, ...initial });
  const [step, setStep] = useState(initialStep);
  const [errors, setErrors] = useState<TripRequestErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  // After a step change, what to focus once the new step is on the page.
  const [focusNext, setFocusNext] = useState<"heading" | TripRequestField | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const receivedRef = useRef<HTMLDivElement>(null);
  const [today, setToday] = useState<string | undefined>(undefined);

  useEffect(() => {
    // The campaign tags, in case this page was the landing page.
    captureFirstTouch();
    // The visitor's own today, for the date pickers' minimum. Set after mount
    // so the server's clock and time zone never disagree with the browser's.
    const now = new Date();
    setToday(
      `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`,
    );
  }, []);

  useEffect(() => {
    if (sent) receivedRef.current?.focus();
  }, [sent]);

  // Runs once the new step is on the page: scrolling before then measured the
  // old step, and a taller new one left a phone looking at its bottom.
  useEffect(() => {
    if (!focusNext) return;
    if (focusNext === "heading") {
      const heading = headingRef.current;
      const top = heading?.getBoundingClientRect().top ?? 0;
      // Back to the top of the form when its heading is off screen. The
      // form's scroll-mt keeps it clear of the fixed nav.
      if (top < 0 || top > window.innerHeight * 0.6) {
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        formRef.current?.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" });
      }
      heading?.focus({ preventScroll: true });
    } else {
      focusField(focusNext);
    }
    setFocusNext(null);
  }, [focusNext, step]);

  function focusField(field: TripRequestField) {
    const target = formRef.current?.elements.namedItem(field);
    // Radio and checkbox groups share one name, so that lookup returns the group.
    const element = target instanceof RadioNodeList ? target[0] : target;
    if (element instanceof HTMLElement) element.focus();
  }

  function firstErrorField(fieldErrors: TripRequestErrors, onStep: number): TripRequestField | undefined {
    return STEPS[onStep]?.fields.find((field) => fieldErrors[field]);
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

  function update<K extends TripRequestField>(field: K, value: TripRequestInput[K]) {
    const next = { ...values, [field]: value };
    setValues(next);
    setErrors((current) => recheck(current, next));
  }

  function toggleVibe(vibe: string) {
    update("vibes", values.vibes.includes(vibe) ? values.vibes.filter((v) => v !== vibe) : [...values.vibes, vibe]);
  }

  function checkOnLeave(field: TripRequestField) {
    const value = values[field];
    if (typeof value !== "string" || !value.trim()) return;
    const checked = validateTripRequest(values);
    setErrors((current) => {
      const error = checked.ok ? undefined : checked.errors[field];
      const rest = { ...current };
      delete rest[field];
      return error ? { ...rest, [field]: error } : rest;
    });
  }

  function goTo(next: number) {
    setStep(next);
  }

  function onContinue() {
    const checked = validateTripRequest(values);
    const here = checked.ok ? {} : stepErrors(step, checked.errors);
    if (Object.keys(here).length > 0) {
      setErrors(here);
      setFocusNext(firstErrorField(here, step) ?? null);
      return;
    }
    setErrors({});
    goTo(step + 1);
    setFocusNext("heading");
  }

  function onBack() {
    setErrors({});
    setFormError(null);
    goTo(step - 1);
    setFocusNext("heading");
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    // Enter on an earlier step means Continue.
    if (step < STEPS.length - 1) {
      onContinue();
      return;
    }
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
      const result = await submitTripRequest(values, { ...firstTouchContext(), sourcePath, idea: idea?.slug }, website);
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

  /** Errors from a full check: go to the first step that has one. */
  function showErrors(all: TripRequestErrors) {
    const at = Math.max(firstStepWithErrors(all), 0);
    const here = stepErrors(at, all);
    setErrors(here);
    if (at !== step) goTo(at);
    setFocusNext(firstErrorField(here, at) ?? "heading");
  }

  if (sent) {
    const how =
      values.contactMethod === "email" ? "an email" : values.contactMethod === "call" ? "a call" : "a text";
    return (
      <div ref={receivedRef} tabIndex={-1} role="status" className="focus:outline-none">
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
          {responseTime} Expect {how} from the Outrider team.
        </p>
        <ol className="m-0 mt-10 flex list-none flex-col gap-5 p-0">
          {[
            ["We reach out", "To ask what we need to know: who's coming, what matters most, what the budget has to cover."],
            ["We plan it", "Places, dates and stays that fit your group, put together into one trip."],
            ["You decide", "We send the plan and the price. Your group says yes, or tells us what to change."],
          ].map(([title, body], index) => (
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

  const current = STEPS[step];
  const last = step === STEPS.length - 1;

  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate className="relative flex scroll-mt-28 flex-col gap-10">
      <div>
        <p className="t-label m-0 text-[--text-secondary]">
          Step {step + 1} of {STEPS.length}
        </p>
        <h2
          ref={headingRef}
          tabIndex={-1}
          className="m-0 mt-2 font-display text-display-s font-medium tracking-title text-[--text] focus:outline-none"
        >
          {current.title}
        </h2>
        {idea && (
          <p className="m-0 mt-3 font-body text-body-s text-[--text-secondary]">
            Starting from{" "}
            <Link href={`/ideas/${idea.slug}`} className="text-[--text] underline decoration-1 underline-offset-4">
              {idea.name}
            </Link>
            . Change anything.
          </p>
        )}
      </div>

      {step === 0 && (
        <div className="flex flex-col gap-8">
          <Tiles
            name="groupType"
            legend="What kind of group?"
            options={GROUP_TYPES}
            checked={(v) => values.groupType === v}
            onToggle={(v) => update("groupType", v)}
            error={errors.groupType}
            required
            disabled={busy}
            className="grid-cols-2 sm:grid-cols-3"
          />
          <Tiles
            name="groupSize"
            legend="Roughly how many of you?"
            options={GROUP_SIZES}
            checked={(v) => values.groupSize === v}
            onToggle={(v) => update("groupSize", v)}
            error={errors.groupSize}
            required
            disabled={busy}
            className="grid-cols-3 sm:grid-cols-5"
            tileClassName="tabular-nums"
          />
          <div className="grid gap-6 sm:grid-cols-2">
            <Field label="School" required error={errors.school}>
              {(p) => (
                <Input
                  {...p}
                  name="school"
                  value={values.school}
                  onChange={(e) => update("school", e.target.value)}
                  onBlur={() => checkOnLeave("school")}
                  autoComplete="organization"
                  maxLength={120}
                  disabled={busy}
                  required
                />
              )}
            </Field>
            <Field label="Chapter or organization" hint="Optional" error={errors.organization}>
              {(p) => (
                <Input
                  {...p}
                  name="organization"
                  value={values.organization}
                  onChange={(e) => update("organization", e.target.value)}
                  onBlur={() => checkOnLeave("organization")}
                  maxLength={120}
                  disabled={busy}
                />
              )}
            </Field>
          </div>
        </div>
      )}

      {step === 1 && (
        <div className="flex flex-col gap-8">
          <fieldset className="m-0 min-w-0 border-0 p-0">
            <legend className="sr-only">When</legend>
            <div className="grid gap-6 sm:grid-cols-2">
              <Field label="From" hint="Your ideal first day" required={!values.datesFlexible} error={errors.dateStart}>
                {(p) => (
                  <Input
                    {...p}
                    name="dateStart"
                    type="date"
                    min={today}
                    value={values.dateStart}
                    onChange={(e) => update("dateStart", e.target.value)}
                    onBlur={() => checkOnLeave("dateStart")}
                    disabled={busy}
                  />
                )}
              </Field>
              <Field label="To" hint="Optional" error={errors.dateEnd}>
                {(p) => (
                  <Input
                    {...p}
                    name="dateEnd"
                    type="date"
                    min={values.dateStart || today}
                    value={values.dateEnd}
                    onChange={(e) => update("dateEnd", e.target.value)}
                    onBlur={() => checkOnLeave("dateEnd")}
                    disabled={busy}
                  />
                )}
              </Field>
            </div>
            <Checkbox
              name="datesFlexible"
              label="Our dates are flexible"
              checked={values.datesFlexible}
              onChange={(e) => update("datesFlexible", e.target.checked)}
              disabled={busy}
              className="mt-2"
            />
          </fieldset>

          <div>
            <Field label="Where are you thinking?" hint="A place, a region, or a few options" required={!values.helpChoose} error={errors.destinations}>
              {(p) => (
                <Input
                  {...p}
                  name="destinations"
                  value={values.destinations}
                  onChange={(e) => update("destinations", e.target.value)}
                  onBlur={() => checkOnLeave("destinations")}
                  maxLength={200}
                  disabled={busy}
                />
              )}
            </Field>
            <Checkbox
              name="helpChoose"
              label="Help us choose"
              checked={values.helpChoose}
              onChange={(e) => update("helpChoose", e.target.checked)}
              disabled={busy}
              className="mt-2"
            />
          </div>

          <Tiles
            name="vibes"
            type="checkbox"
            legend="What matters most?"
            hint="Pick any"
            options={VIBES}
            checked={(v) => values.vibes.includes(v)}
            onToggle={toggleVibe}
            error={errors.vibes}
            disabled={busy}
            className="grid-cols-2 sm:grid-cols-3"
          />

          <Tiles
            name="budget"
            legend="Budget per person"
            hint="Not counting flights"
            options={BUDGETS}
            checked={(v) => values.budget === v}
            onToggle={(v) => update("budget", v)}
            error={errors.budget}
            required
            disabled={busy}
            className="grid-cols-2 sm:grid-cols-3"
          />
        </div>
      )}

      {step === 2 && (
        <div className="flex flex-col gap-8">
          <Field label="Your name" required error={errors.name}>
            {(p) => (
              <Input
                {...p}
                name="name"
                value={values.name}
                onChange={(e) => update("name", e.target.value)}
                onBlur={() => checkOnLeave("name")}
                autoComplete="name"
                maxLength={120}
                disabled={busy}
                required
              />
            )}
          </Field>

          <Tiles
            name="role"
            legend="Your role in the group"
            options={ROLES}
            checked={(v) => values.role === v}
            onToggle={(v) => update("role", v)}
            error={errors.role}
            required
            disabled={busy}
            className="grid-cols-2 sm:grid-cols-4"
          />

          <Tiles
            name="contactMethod"
            legend="How should we reach you?"
            options={CONTACT_METHODS}
            checked={(v) => values.contactMethod === v}
            onToggle={(v) => update("contactMethod", v)}
            error={errors.contactMethod}
            required
            disabled={busy}
            className="grid-cols-3"
          />

          <div className="grid gap-6 sm:grid-cols-2">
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
            <Field
              label="Phone"
              hint={values.contactMethod === "email" ? "Optional, US numbers" : "US numbers only"}
              required={values.contactMethod !== "email"}
              error={errors.phone}
            >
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
                />
              )}
            </Field>
          </div>

          <Field label="Anything else?" hint="Optional" error={errors.notes}>
            {(p) => (
              <Textarea
                {...p}
                name="notes"
                rows={4}
                value={values.notes}
                onChange={(e) => update("notes", e.target.value)}
                onBlur={() => checkOnLeave("notes")}
                maxLength={NOTES_MAX}
                disabled={busy}
                className="min-h-[7.5rem]"
              />
            )}
          </Field>
        </div>
      )}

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
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center">
          {step > 0 && (
            <Button type="button" variant="secondary" size="lg" onClick={onBack} disabled={busy} className="sm:min-w-[9rem]">
              Back
            </Button>
          )}
          <Button
            type="submit"
            variant="primary"
            size="lg"
            block
            disabled={busy}
            aria-busy={busy || undefined}
            className="sm:w-auto sm:min-w-[14rem]"
          >
            {last ? (busy ? "Sending" : "Send to Outrider") : "Continue"}
          </Button>
        </div>
      </div>
    </form>
  );
}
