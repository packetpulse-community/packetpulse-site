"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CheckCircle2, MailCheck } from "lucide-react";
import { EMAIL_CODE_LENGTH, EMAIL_CODE_RESEND_COOLDOWN_SECONDS, VerifyEmailCodeSchema } from "@packetpulse/types";
import { authApi } from "../api/auth.api";
import { AuthField } from "./AuthField";
import { AuthHeader } from "./AuthHeader";
import { forgetEmailToVerify, recallEmailToVerify, secondsFromWaitMessage } from "../lib/verify-handoff";
import { Turnstile, useCaptcha } from "@/shared/components/Turnstile";
import { ApiError } from "@/shared/api/http-client";
import { loginUrlFor } from "@/shared/auth/safe-next";
import { cn } from "@/shared/utils/cn";
import { useT } from "@/shared/i18n";
import { FormSection } from "@/shared/ui/cards/FormSection";
import { Button, buttonVariants } from "@/shared/ui/primitives/Button";

// After the screen changes in place the heading takes focus, so a screen reader announces the new state.
function focusHeading(root: HTMLElement | null) {
  const h = root?.querySelector("h1");
  if (!h) return;
  h.tabIndex = -1;
  h.classList.add("outline-none");
  h.focus();
}

function messageOf(err: unknown, fallback: string) {
  return err instanceof ApiError ? ((err.body as { message?: string } | null)?.message ?? fallback) : fallback;
}

// PRD-001 / SCR-003: type the 6-digit code from the email. Wrong or expired codes get one clear
// message (the server gives the same answer for every failure), five mistakes lock the address for
// 15 minutes, and a new code can be asked for after a cooldown. The code values (6 digits, 10 minutes, 5 tries,
// the resend wait) are the server's; this screen only states them.
export function VerifyEmailCodeForm({ next, codeJustSent = false }: { next?: string | null; codeJustSent?: boolean }) {
  const t = useT();
  const captcha = useCaptcha();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [errors, setErrors] = useState<{ email?: string; code?: string; form?: string }>({});
  const [notice, setNotice] = useState("");
  const [cooldown, setCooldown] = useState(codeJustSent ? EMAIL_CODE_RESEND_COOLDOWN_SECONDS : 0);
  const [busy, setBusy] = useState<"verify" | "resend" | null>(null);
  const [done, setDone] = useState(false);
  const headingRef = useRef<HTMLDivElement>(null);

  useEffect(() => setEmail(recallEmailToVerify()), []);
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);
  useEffect(() => {
    if (done) focusHeading(headingRef.current);
  }, [done]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setNotice("");
    const parsed = VerifyEmailCodeSchema.safeParse({ email: email.trim(), code: code.trim() });
    if (!parsed.success) {
      const flat = parsed.error.flatten().fieldErrors;
      setErrors({ email: flat.email ? t("auth.verify.error.email") : undefined, code: flat.code ? t("auth.verify.error.code", { length: EMAIL_CODE_LENGTH }) : undefined });
      document.getElementById(flat.email ? "verify-email" : "verify-code")?.focus();
      return;
    }
    setErrors({});
    setBusy("verify");
    try {
      await authApi.verifyEmailCode(parsed.data);
      forgetEmailToVerify();
      setDone(true);
    } catch (err) {
      setErrors({ form: messageOf(err, t("auth.verify.error.failed")) });
      document.getElementById("verify-code")?.focus();
    } finally {
      setBusy(null);
    }
  }

  async function onResend() {
    setNotice("");
    const parsedEmail = VerifyEmailCodeSchema.shape.email.safeParse(email.trim());
    if (!parsedEmail.success) {
      setErrors({ email: t("auth.verify.error.email") });
      document.getElementById("verify-email")?.focus();
      return;
    }
    setErrors({});
    setBusy("resend");
    try {
      await authApi.resendEmailCode({ email: parsedEmail.data, captchaToken: captcha.token });
      // Same wording whether or not the address has an account: the server does not say.
      setNotice(t("auth.verify.resent"));
      setCooldown(EMAIL_CODE_RESEND_COOLDOWN_SECONDS);
    } catch (err) {
      if (err instanceof ApiError && err.status === 429) {
        setCooldown(secondsFromWaitMessage(messageOf(err, ""), EMAIL_CODE_RESEND_COOLDOWN_SECONDS));
      }
      setErrors({ form: messageOf(err, t("auth.verify.error.resend")) });
    } finally {
      if (captcha.enabled) captcha.reset();
      setBusy(null);
    }
  }

  if (done) {
    return (
      <div className="flex flex-col gap-6" ref={headingRef}>
        <AuthHeader icon={CheckCircle2} title={t("auth.verify.done.title")} description={t("auth.verify.done.description")} />
        <div className="flex justify-end">
          <Link href={loginUrlFor(next)} className={cn(buttonVariants({ variant: "default" }), "w-full sm:w-auto")}>
            {t("auth.verify.done.action")}
          </Link>
        </div>
      </div>
    );
  }

  const codeError = errors.code ?? errors.form;
  return (
    <div className="flex flex-col gap-6">
      <AuthHeader icon={MailCheck} title={t("auth.verify.title")} description={t("auth.verify.description", { length: EMAIL_CODE_LENGTH })} />
      <form onSubmit={onSubmit} noValidate>
        <FormSection
          title={t("auth.verify.section")}
          why={t("auth.verify.why")}
          actions={
            <>
              <Button type="button" variant="secondary" onClick={onResend} disabled={busy !== null || cooldown > 0 || (captcha.enabled && !captcha.token)} loading={busy === "resend"}>
                {cooldown > 0 ? t("auth.verify.resendIn", { seconds: cooldown }) : busy === "resend" ? t("auth.verify.resending") : t("auth.verify.resend")}
              </Button>
              <Button type="submit" variant="default" loading={busy === "verify"} disabled={busy === "resend"}>
                {busy === "verify" ? t("auth.verify.submitting") : t("auth.verify.submit")}
              </Button>
            </>
          }
        >
          <AuthField
            id="verify-email"
            type="email"
            autoComplete="email"
            label={t("auth.field.email")}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={errors.email}
          />
          <AuthField
            id="verify-code"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete="one-time-code"
            maxLength={EMAIL_CODE_LENGTH}
            label={t("auth.field.code")}
            hint={t("auth.verify.codeHint", { length: EMAIL_CODE_LENGTH })}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, EMAIL_CODE_LENGTH))}
            error={codeError}
            className="text-center text-lg tracking-[0.5em]"
          />
          <p role="status" aria-live="polite" className={cn("text-small text-text-secondary", !notice && "sr-only")}>
            {notice}
          </p>
          {captcha.enabled && !captcha.token && <p className="text-small text-text-secondary">{t("auth.captcha.reason")}</p>}
          <Turnstile captcha={captcha} />
        </FormSection>
      </form>
      <p className="text-center text-small text-text-secondary">
        <Link href="/login" className="font-medium text-text underline">
          {t("auth.verify.backToSignIn")}
        </Link>
      </p>
    </div>
  );
}
