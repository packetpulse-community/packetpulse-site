"use client";

import { useEffect, useRef } from "react";
import { useT } from "@/shared/i18n";

// Long forms show an error summary at the top (Document 2 section 10). It is an alert, so it is announced when
// it appears, takes focus after a failed submit so keyboard users land on it, and links to each field.
export function FormErrorSummary({ errors, focusKey }: { errors: { fieldId: string; message: string }[]; focusKey: number }) {
  const t = useT();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (focusKey > 0 && errors.length > 0) ref.current?.focus();
    // Focus only when a new submit attempt fails, not on every edit.
  }, [focusKey]);
  if (errors.length === 0) return null;
  return (
    <div ref={ref} tabIndex={-1} role="alert" className="rounded-grove-control border border-danger bg-danger-soft p-3 text-small text-danger outline-none focus-visible:ring-[3px] focus-visible:ring-grove-focus">
      <p className="font-semibold">{t(errors.length === 1 ? "auth.summary.one" : "auth.summary.many", { count: errors.length })}</p>
      <ul className="mt-1 list-disc pl-5">
        {errors.map((e) => (
          <li key={e.fieldId}>
            <a
              href={`#${e.fieldId}`}
              onClick={(ev) => {
                // Move focus to the field itself (a radio group has no id, so fall back to its name).
                const el = document.getElementById(e.fieldId) ?? document.querySelector<HTMLElement>(`[name="${e.fieldId}"]`);
                if (!el) return;
                ev.preventDefault();
                el.focus();
                el.scrollIntoView?.({ block: "center" });
              }}
              className="underline underline-offset-2"
            >
              {e.message}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
