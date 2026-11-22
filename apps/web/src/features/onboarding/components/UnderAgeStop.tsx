"use client";

import { useState } from "react";
import { MINIMUM_AGE } from "@packetpulse/types";
import { Alert, AlertDescription, AlertTitle } from "@/shared/ui/primitives/Alert";
import { buttonVariants } from "@/shared/ui/primitives/Button";
import { cn } from "@/shared/utils/cn";
import { DataRightsCentre } from "@/features/data-rights/components/DataRightsCentre";

// PRD-004 / OPEN-20: "Members must be 18 or older; profiles for under-18s are not created". When
// the date of birth shows under 18 we stop, say so plainly, keep nothing, and offer account deletion.
// Applied best suggestion, awaiting owner review: the stop screen and the deletion offer.
export function UnderAgeStop({ onBack }: { onBack: () => void }) {
  const [showDelete, setShowDelete] = useState(false);
  return (
    <div className="flex flex-col gap-4">
      <Alert variant="grove-warning" role="alert">
        <AlertTitle>PacketPulse is for members aged {MINIMUM_AGE} or older</AlertTitle>
        <AlertDescription>
          The date you entered shows you are under {MINIMUM_AGE}, so we cannot create a profile for you. We have not saved the date you typed, and nothing else
          will be added to your account.
        </AlertDescription>
      </Alert>
      <p className="text-sm text-muted-foreground">
        If you made a mistake, go back and enter the right date. Otherwise you can delete your account now. Deleting waits 30 days so you can change your mind.
      </p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <button type="button" onClick={onBack} className={cn(buttonVariants({ variant: "secondary" }), "w-full sm:w-auto")}>
          Back to enter the date again
        </button>
        {!showDelete && (
          <button type="button" onClick={() => setShowDelete(true)} className={cn(buttonVariants({ variant: "destructive" }), "w-full sm:w-auto")}>
            Delete my account
          </button>
        )}
      </div>
      {showDelete && <DataRightsCentre />}
    </div>
  );
}
