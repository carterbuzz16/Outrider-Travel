import { Todo } from "@/components/ui";
import { SHOW_TODOS } from "@/lib/todo";
import type { PlanningStep } from "@/lib/custom-trips";
import type { Pending } from "@/lib/todo";

/*
 * Pieces shared by /plan/how-it-works and every /plan/[useCase] page. Kept
 * beside the process page because that is where they are defined in full; the
 * use-case pages import them from here.
 */

/** Extrabold capitals, the book's HEADLINE, at whatever size the caller sets. */
export const DISPLAY = "font-display font-extrabold uppercase leading-[0.92] tracking-display text-[--text]";

/** A plain text link in the accent, the way /faq links to the Terms. */
export const TEXT_LINK =
  "text-[--accent] underline decoration-1 underline-offset-4 transition-colors duration-fast hover:text-[--text]";

/**
 * The planning steps as big numbers over short lines, the "big numbers" the
 * site uses for presence. A step Carter has not written yet is a TODO marker on
 * previews and is left out on the live site, so the numbering never skips.
 */
export function PlanningSteps({ steps }: { steps: PlanningStep[] }) {
  const shown = SHOW_TODOS ? steps : steps.filter((step) => step.body !== null);
  return (
    <ol className="m-0 grid list-none gap-x-12 gap-y-12 p-0 sm:grid-cols-2 lg:grid-cols-3">
      {shown.map((step, i) => (
        <li key={step.title} className="flex flex-col gap-4">
          <span aria-hidden="true" className="font-display text-display-l font-extrabold leading-none text-[--accent]">
            {String(i + 1).padStart(2, "0")}
          </span>
          <h3 className="t-subheading m-0 text-[--text]">{step.title}</h3>
          {step.body !== null ? (
            <p className="m-0 max-w-[36ch] font-body text-body leading-[1.7] text-[--text-secondary]">{step.body}</p>
          ) : (
            <Todo block>{step.title}: Carter to write this step.</Todo>
          )}
        </li>
      ))}
    </ol>
  );
}

/** Questions whose answers may not be written yet (lib/todo.ts). */
export type PendingQuestion = { q: string; a: Pending<string> };

/** The answered ones, for FAQPage markup: never a question without an answer. */
export function answered(questions: PendingQuestion[]): { q: string; a: string }[] {
  return questions.filter((item): item is { q: string; a: string } => item.a !== null);
}

/**
 * Questions folded the way /faq folds them, so the site has one disclosure
 * pattern. Unanswered questions show as TODO markers on previews and are
 * dropped on the live site.
 */
export function QuestionList({ questions }: { questions: PendingQuestion[] }) {
  const shown = SHOW_TODOS ? questions : answered(questions);
  if (shown.length === 0) return null;
  return (
    <ul className="m-0 flex list-none flex-col p-0">
      {shown.map((item) => (
        <li key={item.q}>
          <details className="group py-5">
            <summary
              className={[
                "flex cursor-pointer list-none items-start justify-between gap-6",
                "t-subheading text-[--text] transition-colors duration-fast",
                "hover:text-[--accent] [&::-webkit-details-marker]:hidden",
              ].join(" ")}
            >
              <span>{item.q}</span>
              <span
                aria-hidden="true"
                className="mt-1 shrink-0 text-[--accent] transition-transform duration-fast group-open:rotate-45"
              >
                +
              </span>
            </summary>
            <div className="mt-4 max-w-measure font-body text-body leading-[1.8] text-[--text-secondary]">
              {item.a !== null ? item.a : <Todo>the answer to this question.</Todo>}
            </div>
          </details>
        </li>
      ))}
    </ul>
  );
}
