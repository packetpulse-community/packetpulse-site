"use client";

import { useId } from "react";
import { cn } from "@/shared/utils/cn";
import { useT } from "@/shared/i18n";
import { CardFrame, CardHeading, CardMeta } from "./CardFrame";

// Form section card (Document 2 section 8): heading, why-we-ask text, fields, errors, save; actions:
// save, cancel. Sensitive fields explain visibility (DES-011), for example "Only recruiters you are
// forwarded to can see this." Errors are listed in a summary at the top of a long form (section 10); the
// summary has role="alert" and links to each field.
export interface FormSectionProps {
  title: string;
  /** Why we ask (DES-011). */
  why?: string;
  /** Who sees the data, for sensitive sections. */
  visibility?: string;
  /** Field errors for the summary: id of the field input and the message. */
  errors?: { fieldId: string; message: string }[];
  /** Fields. */
  children: React.ReactNode;
  /** Save and cancel buttons; primary last (bottom-right), secondary to its left. */
  actions?: React.ReactNode;
  headingLevel?: "h2" | "h3" | "h4";
  className?: string;
}

export function FormSection({ title, why, visibility, errors = [], children, actions, headingLevel = "h2", className }: FormSectionProps) {
  const id = useId();
  const t = useT();
  return (
    <CardFrame as="section" aria-labelledby={`${id}-title`} className={cn("gap-4", className)}>
      <div className="flex flex-col gap-1">
        <CardHeading as={headingLevel} id={`${id}-title`}>
          {title}
        </CardHeading>
        {why && <CardMeta id={`${id}-why`}>{why}</CardMeta>}
        {visibility && <CardMeta className="font-medium text-text">{visibility}</CardMeta>}
      </div>
      {errors.length > 0 && (
        <div role="alert" className="rounded-grove-control border border-danger bg-danger-soft p-3 text-small text-danger">
          <p className="font-semibold">
            {t(errors.length === 1 ? "ui.form.errors.one" : "ui.form.errors.many", { count: errors.length })}
          </p>
          <ul className="mt-1 list-disc pl-5">
            {errors.map((e) => (
              <li key={e.fieldId}>
                <a href={`#${e.fieldId}`} className="underline underline-offset-2">
                  {e.message}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="flex flex-col gap-4">{children}</div>
      {actions && <div className="flex flex-wrap items-center justify-end gap-2 pt-1">{actions}</div>}
    </CardFrame>
  );
}
