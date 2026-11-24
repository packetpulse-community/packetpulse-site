"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Mail, X } from "lucide-react";
import { authApi } from "../api/auth.api";
import { useAuth } from "@/shared/auth/AuthProvider";
import { useT } from "@/shared/i18n";
import { Button } from "@/shared/ui/primitives/Button";

export function ResendVerificationBanner() {
  const t = useT();
  const user = useAuth();
  const [dismissed, setDismissed] = useState(false);
  const [sent, setSent] = useState(false);

  const mutation = useMutation({
    mutationFn: authApi.resendVerification,
    onSuccess: () => setSent(true),
  });

  if (!user || user.emailVerified || dismissed) return null;

  return (
    <div role="status" className="flex items-center justify-between gap-4 rounded-grove-control border border-warning bg-warning-soft px-4 py-3 text-sm text-warning">
      <div className="flex items-center gap-2">
        <Mail className="h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
        <span>
          {sent ? t("auth.resend.sent") : t("auth.resend.prompt")}
        </span>
      </div>
      <div className="flex items-center gap-2">
        {!sent && (
          <Button variant="outline" size="sm" onClick={() => mutation.mutate()} disabled={mutation.isPending}>
            {mutation.isPending ? t("auth.resend.sending") : t("auth.resend.action")}
          </Button>
        )}
        <button type="button" onClick={() => setDismissed(true)} className="text-muted-foreground hover:text-foreground" aria-label={t("auth.resend.dismiss")}>
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
