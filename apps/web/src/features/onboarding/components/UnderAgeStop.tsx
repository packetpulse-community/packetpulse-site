"use client";

import { useState } from "react";
import { MINIMUM_AGE } from "@packetpulse/types";
import { useT } from "@/shared/i18n";
import { Alert, AlertDescription, AlertTitle } from "@/shared/ui/primitives/Alert";
import { buttonVariants } from "@/shared/ui/primitives/Button";
import { cn } from "@/shared/utils/cn";
import { DataRightsCentre } from "@/features/data-rights/components/DataRightsCentre";

// PRD-004 / OPEN-20: "Members must be 18 or older; profiles for under-18s are not created". When
// the date of birth shows under 18 we stop, say so plainly, keep nothing, and offer account deletion.
// Applied best suggestion, awaiting owner review: the stop screen and the deletion offer.
export function UnderAgeStop({ onBack }: { onBack: () => void }) {
  const t = useT();
  const [showDelete, setShowDelete] = useState(false);
  return (
    <div className="flex flex-col gap-4">
      <Alert variant="grove-warning" role="alert">
        <AlertTitle>{t("onboarding.underAge.title", { age: MINIMUM_AGE })}</AlertTitle>
        <AlertDescription>
          {t("onboarding.underAge.body", { age: MINIMUM_AGE })}
        </AlertDescription>
      </Alert>
      <p className="text-sm text-muted-foreground">
        {t("onboarding.underAge.next")}
      </p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <button type="button" onClick={onBack} className={cn(buttonVariants({ variant: "secondary" }), "w-full sm:w-auto")}>
          {t("onboarding.underAge.back")}
        </button>
        {!showDelete && (
          <button type="button" onClick={() => setShowDelete(true)} className={cn(buttonVariants({ variant: "destructive" }), "w-full sm:w-auto")}>
            {t("onboarding.underAge.delete")}
          </button>
        )}
      </div>
      {showDelete && <DataRightsCentre />}
    </div>
  );
}
