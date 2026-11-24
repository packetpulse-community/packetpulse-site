"use client";

import { Check, Circle, X } from "lucide-react";
import { cn } from "@/shared/utils/cn";
import { useT } from "@/shared/i18n";
import { PASSWORD_MAX_BYTES, PASSWORD_MIN_LENGTH, passwordLength, passwordLengthState } from "./password-logic";

// Live helper under a new-password field (OPEN-13, Document 1 section 10.9; DES-013, status never by colour alone).
// It states the only rule there is, how far along the person is, in text AND a glyph:
//   "7 of 12 characters" with an open circle, then "12 of 12 characters. Long enough." with a tick.
// There is no checklist of capitals, numbers or symbols because none is required.
// For screen readers the visible text is not announced on every key press; a separate polite status line
// changes only when the state changes (short, long enough, too long), so typing is not interrupted.
export function PasswordRequirements({ password, id }: { password: string; id: string }) {
  const t = useT();
  const state = passwordLengthState(password);
  const count = passwordLength(password);
  const shown = Math.min(count, PASSWORD_MIN_LENGTH);

  const text =
    state === "ok"
      ? t("password.length.ok", { count, min: PASSWORD_MIN_LENGTH })
      : state === "tooLong"
        ? t("password.length.tooLong", { max: PASSWORD_MAX_BYTES })
        : t("password.length.progress", { count, min: PASSWORD_MIN_LENGTH });
  // Constant text per state, so it is announced once when the state changes, never per key press.
  const announcement =
    state === "ok" ? t("password.length.announceOk") : state === "tooLong" ? t("password.length.tooLong", { max: PASSWORD_MAX_BYTES }) : state === "short" ? t("password.length.announceShort", { min: PASSWORD_MIN_LENGTH }) : "";

  const Glyph = state === "ok" ? Check : state === "tooLong" ? X : Circle;
  return (
    <div id={id} className="flex flex-col gap-1.5">
      <p className={cn("flex items-center gap-1.5 text-small", state === "ok" ? "text-success" : state === "tooLong" ? "text-danger" : "text-text-secondary")}>
        <Glyph className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{text}</span>
      </p>
      <div aria-hidden="true" className="h-1.5 w-full overflow-hidden rounded-full bg-surface-subtle">
        <div
          className={cn("h-full rounded-full transition-[width] motion-reduce:transition-none", state === "tooLong" ? "bg-danger" : state === "ok" ? "bg-success" : "bg-primary")}
          style={{ width: `${state === "tooLong" ? 100 : Math.round((shown / PASSWORD_MIN_LENGTH) * 100)}%` }}
        />
      </div>
      <p role="status" aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </div>
  );
}

// "Passwords match" / "do not match yet", text and glyph, announced only when it changes.
export function PasswordMatch({ password, confirm, id }: { password: string; confirm: string; id: string }) {
  const t = useT();
  if (confirm.length === 0) return <p id={id} role="status" aria-live="polite" className="sr-only" />;
  const match = password === confirm;
  const Glyph = match ? Check : Circle;
  return (
    <p id={id} role="status" aria-live="polite" className={cn("flex items-center gap-1.5 text-small", match ? "text-success" : "text-text-secondary")}>
      <Glyph className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{match ? t("password.match.yes") : t("password.match.no")}</span>
    </p>
  );
}
