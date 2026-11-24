"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, LayoutDashboard } from "lucide-react";
import type { ForumMyActivity, ForumReputation, NotificationListResponse, ProfileSummary } from "@packetpulse/types";
import { PageHeader } from "@/shared/components/PageHeader";
import { CandidateTypeConfirmation } from "@/features/profile/components/CandidateTypeConfirmation";
import { CompletenessCard, ReadinessCard } from "@/features/profile/components/ProfileSummaryCards";
import { Alert, AlertDescription, AlertTitle } from "@/shared/ui/primitives/Alert";
import { buttonVariants } from "@/shared/ui/primitives/Button";
import { ErrorState } from "@/shared/ui/primitives/ErrorState";
import { cn } from "@/shared/utils/cn";
import { computeLoop, gettingStarted, nextStep } from "../lib/loop-state";
import { GettingStarted } from "./GettingStarted";
import { LoopTracker } from "./LoopTracker";
import { NextStepCard } from "./NextStepCard";
import { RecentActivity } from "./RecentActivity";

// SCR-004 Dashboard: "Loop tracker, next step, completeness, getting-started list". The page loads every part on
// the server; a part that failed arrives as null and shows an error with a retry (a refresh of the route), so one
// failed call never blanks the page (DES-001). Module scope is the neutral brand: the module colours appear only on
// the loop's stage cards (Doc 2 s4.2: never a whole page one module colour).
export interface DashboardViewProps {
  firstName: string;
  isApproved: boolean;
  summary: ProfileSummary | null;
  certificateCount: number | null;
  reputation: ForumReputation | null;
  activity: ForumMyActivity | null;
  notifications: NotificationListResponse | null;
}

export function DashboardView({ firstName, isApproved, summary, certificateCount, reputation, activity, notifications }: DashboardViewProps) {
  const router = useRouter();
  const retry = () => router.refresh();
  const input = { summary, certificateCount, reputation, activity };
  const step = nextStep(input);
  const unread = notifications?.unreadCount ?? 0;

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        icon={LayoutDashboard}
        title={`Welcome, ${firstName}`}
        description="Your path from learning to getting hired, and the one thing to do next."
        action={
          <Link href="/notifications" className={cn(buttonVariants({ variant: "secondary" }))}>
            <Bell aria-hidden="true" className="h-4 w-4" />
            Notifications
            {notifications && <span className="font-mono tabular-nums">{unread > 0 ? `(${unread} unread)` : "(none unread)"}</span>}
          </Link>
        }
      />

      {!isApproved && (
        <Alert variant="grove-warning" role="status">
          <AlertTitle>Your account is waiting for approval</AlertTitle>
          <AlertDescription>An admin reviews new members. You will get a notification when your account is approved.</AlertDescription>
        </Alert>
      )}

      {summary?.candidateTypeNeedsConfirmation && summary.candidateType && (
        <div id="confirm-type" className="scroll-mt-24">
          <CandidateTypeConfirmation proposed={summary.candidateType} onConfirmed={retry} />
        </div>
      )}

      {summary && step ? (
        <NextStepCard step={step} summary={summary} />
      ) : (
        <ErrorState
          title="We could not load your next step."
          description="Your details are safe. Check your connection and try again."
          retry={{ label: "Try again", onClick: retry }}
        />
      )}

      <LoopTracker stages={computeLoop(input)} />

      <section aria-label="Profile completeness and recruiter readiness" className="grid gap-6 lg:grid-cols-2">
        {summary ? (
          <>
            <CompletenessCard summary={summary} />
            <ReadinessCard summary={summary} />
          </>
        ) : (
          <ErrorState
            className="lg:col-span-2"
            title="We could not load your profile summary."
            description="Completeness and recruiter readiness could not be read. Try again in a moment."
            retry={{ label: "Try again", onClick: retry }}
          />
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <GettingStarted items={gettingStarted(input)} />
        <RecentActivity data={notifications} onRetry={retry} />
      </div>
    </div>
  );
}
