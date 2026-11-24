"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CheckCircle2, XCircle, Loader2 } from "lucide-react";
import { authApi } from "../api/auth.api";
import { AuthHeader } from "./AuthHeader";
import { ApiError } from "@/shared/api/http-client";
import { cn } from "@/shared/utils/cn";
import { useT } from "@/shared/i18n";
import { buttonVariants } from "@/shared/ui/primitives/Button";

// After the screen changes in place the heading takes focus, so a screen reader announces the new state.
function focusHeading(root: HTMLElement | null) {
  const h = root?.querySelector("h1");
  if (!h) return;
  h.tabIndex = -1;
  h.classList.add("outline-none");
  h.focus();
}

function errorMessage(err: unknown, fallback: string) {
  return err instanceof ApiError ? ((err.body as { message?: string })?.message ?? fallback) : fallback;
}

type Status = "verifying" | "success" | "error";

// The older link in an email (?token=): verifies on load and says what happened, with one action.
export function VerifyEmailStatus({ token }: { token: string | null }) {
  const t = useT();
  const [status, setStatus] = useState<Status>(token ? "verifying" : "error");
  const [message, setMessage] = useState(t("auth.link.missing"));
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!token) return;
    authApi
      .verifyEmail(token)
      .then(() => setStatus("success"))
      .catch((err) => {
        setStatus("error");
        setMessage(errorMessage(err, t("auth.link.invalid")));
      });
    // The translator is stable for the page's language; the request runs once per token.
  }, [token]);
  useEffect(() => {
    if (status !== "verifying") focusHeading(ref.current);
  }, [status]);

  if (status === "verifying") {
    return (
      <div role="status" className="flex flex-col items-center gap-4 text-center">
        <Loader2 className="h-10 w-10 animate-spin text-primary motion-reduce:animate-none" aria-hidden="true" />
        <p className="text-text-secondary">{t("auth.link.verifying")}</p>
      </div>
    );
  }

  const ok = status === "success";
  return (
    <div ref={ref} className="flex flex-col gap-6">
      <AuthHeader
        icon={ok ? CheckCircle2 : XCircle}
        title={ok ? t("auth.link.successTitle") : t("auth.link.failedTitle")}
        description={ok ? t("auth.link.successDescription") : `${message} ${t("auth.link.failedHelp")}`}
      />
      <div className="flex justify-end">
        <Link href="/login" className={cn(buttonVariants({ variant: "default" }), "w-full sm:w-auto")}>
          {t("auth.link.signIn")}
        </Link>
      </div>
    </div>
  );
}
