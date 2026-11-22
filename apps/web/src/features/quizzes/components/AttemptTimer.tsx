"use client";

import { useEffect, useRef, useState } from "react";
import { Clock } from "lucide-react";
import { cn } from "@/shared/utils/cn";
import { announcementFor } from "../api/attempt-logic";
import { formatClock, remainingSeconds } from "../api/attempt-timer";

// The visible countdown, always on screen during the attempt, against the server's clock. It is NOT a
// live region: a screen reader would read every second. Instead a separate polite status line speaks
// at 10 minutes and at 1 minute only (SCR-034). The server enforces the deadline either way.
export function AttemptTimer({ deadlineAt, offsetMs, onExpire }: { deadlineAt: string; offsetMs: number; onExpire: () => void }) {
  const [remaining, setRemaining] = useState(() => remainingSeconds(deadlineAt, offsetMs, Date.now()) ?? 0);
  const [announcement, setAnnouncement] = useState("");
  const previous = useRef<number | null>(null);
  const expire = useRef(onExpire);
  expire.current = onExpire;

  useEffect(() => {
    previous.current = null;
    const tick = () => {
      const left = remainingSeconds(deadlineAt, offsetMs, Date.now()) ?? 0;
      const said = announcementFor(previous.current, left);
      if (said) setAnnouncement(said);
      previous.current = left;
      setRemaining(left);
      if (left === 0) expire.current();
    };
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [deadlineAt, offsetMs]);

  const low = remaining <= 60;
  return (
    <div className="flex items-center gap-2">
      <span
        role="timer"
        aria-live="off"
        className={cn(
          "inline-flex items-center gap-1.5 rounded-grove-control border px-3 py-1.5 text-sm font-medium tabular-nums",
          low ? "border-danger bg-danger-soft text-danger" : "border-border bg-surface text-text",
        )}
      >
        <Clock className="h-4 w-4" aria-hidden="true" />
        <span className="text-text-secondary">Time left</span>
        <span>{formatClock(remaining)}</span>
        {low && remaining > 0 ? <span>(less than a minute)</span> : null}
      </span>
      <p role="status" aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </div>
  );
}
