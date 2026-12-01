import Form from "next/form";
import { Button, Input, cn } from "@/components/ui";
import { GROUP_SIZES, GROUP_TYPES } from "@/lib/trip-request";
import Tiles from "./Tiles";

/**
 * The custom trip request's first step, asked on the home page (1 December
 * 2026): what kind of group, how many, which school. Continue opens /plan with
 * those answers in the address (?type=&size=&school=, the names
 * parsePlanPrefill reads), so the visitor lands on step two.
 *
 * A GET form through next/form: before any script loads it is an ordinary
 * HTML form (the browser checks the required answers itself), and after, it
 * navigates without a full page load. `from=home` tells /plan where the
 * request started, which the team sees beside it.
 */
export default function PlanStart({ cta, className }: { cta: string; className?: string }) {
  return (
    <Form action="/plan" className={cn("flex flex-col gap-8", className)}>
      <input type="hidden" name="from" value="home" />
      <Tiles
        name="type"
        legend="What kind of group?"
        options={GROUP_TYPES}
        required
        className="grid-cols-2 sm:grid-cols-4"
      />
      <Tiles
        name="size"
        legend="Roughly how many of you?"
        options={GROUP_SIZES}
        required
        className="grid-cols-3 sm:grid-cols-5"
        tileClassName="tabular-nums"
      />
      <div className="flex flex-col gap-6 sm:flex-row sm:items-end">
        <div className="sm:max-w-sm sm:flex-1">
          {/* Field's own markup, written out: Field is a client component that
              takes a render function, which a server component cannot hand it. */}
          <div className="flex flex-col gap-2">
            <label htmlFor="plan-start-school" className="t-micro text-[--text-secondary]">
              School
              <span aria-hidden="true" className="ml-1.5 text-[--flag-ink]">
                *
              </span>
            </label>
            <Input id="plan-start-school" name="school" autoComplete="organization" maxLength={120} required />
          </div>
        </div>
        <Button type="submit" variant="primary" size="lg" className="sm:min-w-[12rem]">
          {cta}
        </Button>
      </div>
    </Form>
  );
}
