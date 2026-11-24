"use client";

import { forwardRef, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { cn } from "@/shared/utils/cn";
import { useT } from "@/shared/i18n";
import { PasswordRequirements } from "./PasswordRequirements";

// One password field for every screen (Document 2 section 10 forms; OPEN-13 password policy):
// label above and always visible, hint, a show/hide control, errors under the field linked with
// aria-describedby and announced (role="alert"). Paste is never blocked and the browser's password manager
// works: real type=password input, a proper autocomplete value, no onPaste/onCopy handlers, no autocomplete="off".
// For a NEW password (`newPassword`) the live length helper sits under the field.
export interface PasswordFieldProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type" | "id" | "value" | "autoComplete"> {
  id: string;
  label: string;
  autoComplete: "new-password" | "current-password";
  /** Current value, needed for the live helper (read it with watch()). */
  value?: string;
  hint?: string;
  error?: string;
  /** Shows the live length helper (new passwords only). */
  newPassword?: boolean;
}

export const PasswordField = forwardRef<HTMLInputElement, PasswordFieldProps>(function PasswordField(
  { id, label, autoComplete, value = "", hint, error, newPassword = false, className, ...inputProps },
  ref,
) {
  const t = useT();
  const [shown, setShown] = useState(false);
  const hintId = `${id}-hint`;
  const helperId = `${id}-helper`;
  const errorId = `${id}-error`;
  const describedBy = [hint ? hintId : "", newPassword ? helperId : "", error ? errorId : ""].filter(Boolean).join(" ") || undefined;

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-small font-medium text-text">
        {label}
      </label>
      <div className="relative">
        <input
          {...inputProps}
          ref={ref}
          id={id}
          type={shown ? "text" : "password"}
          autoComplete={autoComplete}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cn("min-h-10 w-full rounded-grove-control border border-input bg-background px-3 py-2.5 pr-12 text-text", error && "border-danger", className)}
        />
        <button
          type="button"
          onClick={() => setShown((s) => !s)}
          aria-pressed={shown}
          aria-label={t("password.show")}
          title={shown ? t("password.hide") : t("password.show")}
          className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-grove-control text-text-secondary hover:text-text focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-grove-focus"
        >
          {shown ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
        </button>
      </div>
      {hint && (
        <p id={hintId} className="text-small text-text-secondary">
          {hint}
        </p>
      )}
      {newPassword && <PasswordRequirements id={helperId} password={value} />}
      {error && (
        <p id={errorId} role="alert" className="text-small text-danger">
          {error}
        </p>
      )}
    </div>
  );
});
