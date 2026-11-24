"use client";

import { forwardRef } from "react";
import { cn } from "@/shared/utils/cn";

// A labelled text field for the auth screens (Document 2 section 10 forms): label above and always visible,
// optional hint, error under the field linked with aria-describedby and announced (role="alert"). Entered text
// is never cleared on error because the value stays in the form state.
export interface AuthFieldProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "id"> {
  id: string;
  label: string;
  hint?: string;
  error?: string;
}

export const AuthField = forwardRef<HTMLInputElement, AuthFieldProps>(function AuthField({ id, label, hint, error, className, ...props }, ref) {
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint ? hintId : "", error ? errorId : ""].filter(Boolean).join(" ") || undefined;
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="text-small font-medium text-text">
        {label}
      </label>
      <input
        {...props}
        ref={ref}
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cn("min-h-10 w-full rounded-grove-control border border-input bg-background px-3 py-2.5 text-text", error && "border-danger", className)}
      />
      {hint && (
        <p id={hintId} className="text-small text-text-secondary">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="text-small text-danger">
          {error}
        </p>
      )}
    </div>
  );
});
