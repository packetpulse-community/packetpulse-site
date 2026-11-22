"use client";

import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { EXTRA_TIME_MAX_SECONDS } from "@packetpulse/types";
import { adminClientApi } from "@/features/admin/api/admin.api";
import { ApiError } from "@/shared/api/http-client";
import { Alert } from "@/shared/ui/primitives/Alert";
import { Button } from "@/shared/ui/primitives/Button";
import { quizzesClientApi } from "../api/quizzes.api";

const inputClass = "w-full rounded-grove-control border border-input bg-background px-3 py-2 text-sm";

// Accessibility (Document 1 section 10.2): "Extra time on request, approved by an Admin". The Admin
// picks the member, the minutes and a reason; the reason is written to the audit log with the grant.
export function QuizExtraTimePanel({ quizId, timed }: { quizId: string; timed: boolean }) {
  const [search, setSearch] = useState("");
  const [memberId, setMemberId] = useState<string | null>(null);
  const [minutes, setMinutes] = useState(15);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  const { data: users } = useQuery({
    queryKey: ["extra-time-members", search],
    queryFn: () => adminClientApi.listUsers({ search, limit: 5 }),
    enabled: search.trim().length >= 2,
  });

  const grant = useMutation({
    mutationFn: () => quizzesClientApi.grantExtraTime(quizId, { userId: memberId!, extraSeconds: Math.round(minutes * 60), reason: reason.trim() }),
    onSuccess: (res) => {
      toast.success(res.appliedToAttemptId ? "Extra time added to the attempt that is running." : "Extra time will be added to the member's next attempt.");
      setReason("");
      setMemberId(null);
      setError(null);
    },
    onError: (err) => setError(err instanceof ApiError ? ((err.body as { message?: string })?.message ?? "Could not grant extra time") : "Could not grant extra time"),
  });

  const maxMinutes = EXTRA_TIME_MAX_SECONDS / 60;
  const valid = !!memberId && minutes >= 1 && minutes <= maxMinutes && reason.trim().length >= 10;

  return (
    <section aria-labelledby="extra-time-heading" className="flex flex-col gap-3 rounded-grove-card border border-border bg-surface p-4 text-text">
      <h2 id="extra-time-heading" className="text-card-title">
        Extra time on request
      </h2>
      <p className="text-small text-text-secondary">
        Approve extra time for one member. It is added to their running attempt, or to the next one they start. The reason is saved in the audit log.
      </p>
      {!timed && <Alert variant="grove-information">This quiz has no time limit, so extra time does not apply.</Alert>}
      {timed && (
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (valid) grant.mutate();
          }}
        >
          <div className="flex flex-col gap-1">
            <label htmlFor="extra-member-search" className="text-sm font-medium">
              Find the member (name or email)
            </label>
            <input id="extra-member-search" className={inputClass} value={search} onChange={(e) => setSearch(e.target.value)} autoComplete="off" />
          </div>
          {users && users.data.length > 0 && (
            <fieldset className="flex flex-col gap-1">
              <legend className="text-sm font-medium">Choose a member</legend>
              {users.data.map((u) => (
                <label key={u.id} className="flex min-h-10 items-center gap-2 text-small">
                  <input type="radio" name="extra-member" checked={memberId === u.id} onChange={() => setMemberId(u.id)} />
                  {u.firstName} {u.lastName} <span className="text-text-secondary">{u.email}</span>
                </label>
              ))}
            </fieldset>
          )}
          {users && users.data.length === 0 && search.trim().length >= 2 && <p className="text-small text-text-secondary">No member matches.</p>}
          <div className="flex flex-col gap-1 sm:max-w-xs">
            <label htmlFor="extra-minutes" className="text-sm font-medium">
              Extra minutes (1 to {maxMinutes})
            </label>
            <input id="extra-minutes" type="number" min={1} max={maxMinutes} className={inputClass} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="extra-reason" className="text-sm font-medium">
              Reason (at least 10 characters)
            </label>
            <textarea id="extra-reason" rows={2} className={inputClass} value={reason} onChange={(e) => setReason(e.target.value)} />
          </div>
          {error && <Alert variant="grove-danger">{error}</Alert>}
          <Button type="submit" variant="default" className="w-fit" disabled={!valid || grant.isPending}>
            {grant.isPending ? "Granting…" : "Grant extra time"}
          </Button>
        </form>
      )}
    </section>
  );
}
