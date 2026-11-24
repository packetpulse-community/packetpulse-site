"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { type CandidateType, type OnboardingStatus } from "@packetpulse/types";
import { useT } from "@/shared/i18n";
import { onboardingClientApi } from "@/features/onboarding/api/onboarding.api";
import { CandidateTypeChoice } from "@/features/onboarding/components/DetailsFields";
import { Alert, AlertTitle } from "@/shared/ui/primitives/Alert";
import { buttonVariants } from "@/shared/ui/primitives/Button";
import { cn } from "@/shared/utils/cn";
import { ApiError } from "@/shared/api/http-client";

// Owner decision (22 Nov 2026): an existing member's 1.x level was mapped to a PROPOSED Fresher or
// Experienced choice. Each member sees this one-time confirmation; saving the choice (the same or the
// other) makes it theirs and the notice never shows again. The dashboard can render this component too.
export function CandidateTypeConfirmation({ proposed, onConfirmed }: { proposed: CandidateType; onConfirmed: (status: OnboardingStatus) => void }) {
  const t = useT();
  const [value, setValue] = useState<CandidateType>(proposed);
  const [error, setError] = useState("");
  const save = useMutation({
    mutationFn: () => onboardingClientApi.save({ candidateType: value }),
    onSuccess: onConfirmed,
    onError: (err) => setError(err instanceof ApiError ? ((err.body as { message?: string } | null)?.message ?? t("profile.confirmType.failed")) : t("profile.confirmType.failed")),
  });
  return (
    <Alert variant="grove-information" role="region" aria-labelledby="confirm-type-title">
      <AlertTitle id="confirm-type-title">{t("profile.confirmType.title", { type: t(`details.type.${proposed}`) })}</AlertTitle>
      {/* A div, not AlertDescription (a <p>): a form inside a paragraph is invalid HTML and warns on hydration. */}
      <div className="text-sm [&_p]:leading-relaxed">
        <form
          noValidate
          className="mt-2 flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            setError("");
            save.mutate();
          }}
        >
          <p>{t("profile.confirmType.body")}</p>
          <CandidateTypeChoice value={value} onChange={setValue} error={error} name="confirmCandidateType" />
          <button type="submit" disabled={save.isPending} className={cn(buttonVariants({ variant: "gradient" }), "w-fit")}>
            {save.isPending ? t("common.saving") : t("profile.confirmType.button", { type: t(`details.type.${value}`) })}
          </button>
        </form>
      </div>
    </Alert>
  );
}
