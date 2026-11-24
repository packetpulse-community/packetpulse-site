"use client";

import { useQuery } from "@tanstack/react-query";
import { privacyApi, privacyKeys } from "../api/privacy.api";
import { ErrorState } from "@/shared/ui/primitives/ErrorState";
import { Skeleton } from "@/shared/ui/primitives/Skeleton";
import { ConsentList } from "./ConsentCentre";

// SCR-038 "Withdraw consent (list)": the same list and the same one-click withdrawal as Privacy and consent
// (API-008), so a member can withdraw without leaving the data-rights page. Each withdrawal is its own dated record.
export function WithdrawConsentSection() {
  const { data, isPending, isError, refetch } = useQuery({ queryKey: privacyKeys.consents, queryFn: privacyApi.myConsents });
  if (isPending) return <Skeleton className="h-40 w-full" />;
  if (isError) {
    return (
      <ErrorState
        title="We could not load your consents."
        description="Check your connection and try again. Nothing was changed."
        retry={{ label: "Try again", onClick: () => void refetch() }}
      />
    );
  }
  return (
    <ConsentList
      view={data}
      id="withdraw"
      title="Withdraw consent"
      description="Each choice is saved with the date and the version you saw. You can withdraw an optional choice at any time; withdrawing is as easy as giving."
    />
  );
}
