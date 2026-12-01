import type { InputHTMLAttributes } from "react";
import { cn } from "@/components/ui";

/**
 * Answers as big tiles rather than a dropdown: one tap on a phone, and every
 * answer visible. Native radios or checkboxes underneath (visually hidden,
 * still focusable), so arrow keys, required and screen readers behave as the
 * browser means them to, and the home page's first step works as a plain GET
 * form before any script loads. The ambassador form's TileChoice, generalized.
 *
 * Controlled when `checked` is given (the /plan form), uncontrolled otherwise
 * (the home page). No "use client": it holds no state, so it renders on either
 * side.
 */
export default function Tiles({
  name,
  legend,
  options,
  type = "radio",
  checked,
  onToggle,
  error,
  hint,
  required = false,
  disabled = false,
  className,
  tileClassName,
  inputProps,
}: {
  name: string;
  legend: string;
  options: ReadonlyArray<{ value: string; label: string }>;
  type?: "radio" | "checkbox";
  /** Controlled: whether a value is chosen. */
  checked?: (value: string) => boolean;
  onToggle?: (value: string) => void;
  error?: string;
  hint?: string;
  required?: boolean;
  disabled?: boolean;
  /** The grid's columns. */
  className?: string;
  /** The tile's height and type. */
  tileClassName?: string;
  /** Extra attributes for every input (the home page's form="" link). */
  inputProps?: InputHTMLAttributes<HTMLInputElement>;
}) {
  const errorId = `${name}-error`;
  const hintId = `${name}-hint`;
  const describedBy = [hint && !error ? hintId : null, error ? errorId : null].filter(Boolean).join(" ") || undefined;
  return (
    <fieldset className="m-0 min-w-0 border-0 p-0" aria-describedby={describedBy}>
      <legend className="t-micro mb-2 p-0 text-[--text-secondary]">
        {legend}
        {required && (
          <span aria-hidden="true" className="ml-1.5 text-[--flag-ink]">
            *
          </span>
        )}
      </legend>
      <div className={cn("grid gap-2", className)}>
        {options.map((option) => (
          <label key={option.value} className="relative block cursor-pointer has-[:disabled]:cursor-not-allowed">
            <input
              {...inputProps}
              type={type}
              name={name}
              value={option.value}
              {...(checked
                ? { checked: checked(option.value), onChange: () => onToggle?.(option.value) }
                : {})}
              disabled={disabled}
              // A checkbox group is "pick any": only a radio group can be required.
              required={type === "radio" ? required : undefined}
              className="peer sr-only"
            />
            <span
              className={cn(
                "flex h-full min-h-12 items-center justify-center border px-3 py-2 text-center font-display text-body font-medium leading-tight",
                "transition-colors duration-fast ease-out",
                // The same edges as a text field: the control rule, the flag
                // when the question is unanswered on submit.
                error ? "border-[--flag]" : "border-[--control-rule] hover:border-[--text-secondary]",
                "text-[--text]",
                "peer-checked:border-[--accent-solid] peer-checked:bg-[--accent-solid] peer-checked:text-[--accent-contrast]",
                "peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[--focus-ring]",
                "peer-disabled:opacity-50",
                tileClassName,
              )}
            >
              {option.label}
            </span>
          </label>
        ))}
      </div>
      {hint && !error && (
        <p id={hintId} className="mt-2 font-body text-body-s text-[--text-muted]">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="t-micro mt-2 text-[--flag-ink]">
          {error}
        </p>
      )}
    </fieldset>
  );
}
