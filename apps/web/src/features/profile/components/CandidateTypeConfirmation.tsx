"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { CANDIDATE_TYPE_LABELS, type CandidateType, type OnboardingStatus } from "@packetpulse/types";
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
  const [value, setValue] = useState<CandidateType>(proposed);
  const [error, setError] = useState("");
  const save = useMutation({
    mutationFn: () => onboardingClientApi.save({ candidateType: value }),
    onSuccess: onConfirmed,
    onError: (err) => setError(err instanceof ApiError ? ((err.body as { message?: string } | null)?.message ?? "We could not save this") : "We could not save this"),
  });
  return (
    <Alert variant="grove-information" role="region" aria-labelledby="confirm-type-title">
      <AlertTitle id="confirm-type-title">Please confirm that you are {CANDIDATE_TYPE_LABELS[proposed]}</AlertTitle>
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
          <p>We set this from the experience level you gave us before. It decides which details you need to give. You only need to confirm it once.</p>
          <CandidateTypeChoice value={value} onChange={setValue} error={error} name="confirmCandidateType" />
          <button type="submit" disabled={save.isPending} className={cn(buttonVariants({ variant: "gradient" }), "w-fit")}>
            {save.isPending ? "Saving…" : `Confirm ${CANDIDATE_TYPE_LABELS[value]}`}
          </button>
        </form>
      </div>
    </Alert>
  );
}
