import type { ReactNode } from "react";
import { SHOW_TODOS } from "@/lib/todo";

/**
 * Where a fact only Carter can supply will go (lib/todo.ts). A dashed, labelled
 * marker in development and on Vercel previews; nothing on the live site.
 * Server-only by design: SHOW_TODOS reads VERCEL_ENV, which the browser never
 * sees.
 */
export default function Todo({ children, block = false }: { children: ReactNode; block?: boolean }) {
  if (!SHOW_TODOS) return null;
  const Tag = block ? "div" : "span";
  return (
    <Tag
      data-todo=""
      className={
        (block ? "my-4 block px-4 py-3 " : "inline-block px-2 py-0.5 ") +
        "border border-dashed border-[--flag] font-body text-body-s text-[--flag-ink]"
      }
    >
      TODO: {children}
    </Tag>
  );
}
