# Background jobs (BullMQ, or Postgres when Redis is off)

Slow or fallible work runs off the request thread on queues. Code talks to a `JobQueue`
(`apps/backend/src/common/jobs`), never to BullMQ directly, and one of two drivers is active for the whole
process, chosen when the backend starts (see "Redis mode" below):

- **Redis mode on (default):** BullMQ on Redis, exactly as before.
- **Redis mode off:** the `background_jobs` table in Postgres. No connection to Redis is made.

Email and fan-out settings live in `apps/backend/src/modules/notifications/infrastructure/queue/queue-config.ts`.
A processor is a class marked `@JobProcessor(queue, settings)` with a `process(job)` method and optional
`onCompleted`, `onFailed`, `onStalled`, `onError`; a registry starts one worker per processor with the active driver.

## Queues

| Queue | Processor | Owner | Attempts | Backoff | Concurrency | What it does |
|---|---|---|---|---|---|---|
| `email` | `EmailProcessor` | notifications | 5 | exponential from 10 s | 1, limiter 2 jobs/s | sends one email |
| `fanout` | `FanoutProcessor` | notifications | 3 | exponential from 2 s | 5 | writes the `notifications` row, pushes over the socket, asks the dispatcher |
| `data-rights` | `DataRightsProcessor` | data-rights | export `EXPORT_MAX_ATTEMPTS`, erase 5 | exponential from 30 s / 60 s | 2 | member export, account erasure, hourly sweep (due erasures, expired exports, retention) |
| `resume-parse` | `ResumeProcessor` | resumes | 3 | exponential from 30 s | 1 | reads an uploaded resume; sweep every 10 minutes (re-queue lost parses, drop abandoned uploads) |
| `assessments` | `AssessmentProcessor` | quizzes | 1 | n/a | 1 | daily certificate-expiry reminders (follow-up F13) |

The schedulers (data-rights hourly, resume-parse every 10 minutes, assessments daily) are off under `NODE_ENV=test`
unless `DATA_RIGHTS_SCHEDULER`, `RESUMES_SCHEDULER` or `ASSESSMENT_SCHEDULER` is `on`.

## Redis mode (owner request 24 Nov 2026)

Production uses a hosted Redis billed per command, so the owner can run production with Redis off and switch it on
when the milestones are final. The mode is decided **once, when the backend starts**; it is never hot-switched.

Precedence: environment variable `REDIS_MODE=on|off` wins; otherwise the database switch `infrastructure.redis`
(Admin, Feature switches; super admin only, a reason is required, the change is audited; default on); otherwise on.
The page shows the **current** mode (what this process booted with), the **pending** mode (what the switch says now),
and waiting, delayed, active and failed jobs per queue, and says that a change applies after the next restart.
`GET /api/admin/infrastructure/redis` returns the same.

| Concern | Redis on | Redis off |
|---|---|---|
| Jobs | BullMQ | `background_jobs` table, `FOR UPDATE SKIP LOCKED` |
| Schedulers | BullMQ job schedulers | in-process timer; a Postgres advisory lock and a key per period insert one job per period, so with several instances it still runs once |
| Sign-in, reset-code and email-code counters, resend cap, cooldown | Redis `INCR`/`EXPIRE`/`SET NX` | `rate_counters` table, one atomic upsert per increment, same limits |
| Realtime push and presence | Redis pub/sub and a Redis set | in-process (one backend instance) |
| Feature switches | database, 5 s in-process cache, shared Redis cache | database and the same 5 s cache |
| Admin system status | pings Redis | reports Redis as off, no ping |

**What stays identical in both modes (TASK-016, TEST-009):** a failed job retries with backoff and a job is not run
twice for the same idempotency key; a permanent failure (`UnrecoverableError`) does not retry; a stalled job is put back once
(`maxStalledCount` 1), then failed, and the stalled handler logs the `"alert":true` line and calls the webhook; concurrency
and the email limiter apply; delayed jobs (quiet hours) survive a restart.

**Postgres driver details.** Rows are claimed by status `waiting` and `run_at <= now`; delay and retry backoff are `run_at`.
A worker looks for work every **15 to 30 seconds** (random, so instances do not line up) and at once when a job is added in
the same process, and sooner when a known job is due earlier. While a job runs its lock is renewed every `lockDuration/2`; a
check every `stalledInterval` reclaims jobs whose lock is older than `lockDuration`. Finished rows are removed after 24 h
(completed) or 7 days (failed), the same retention as above, and that is also how long a repeated idempotency key is ignored.
Idle cost is one cheap indexed query per queue every 15 to 30 s plus one stalled check per queue every 2 minutes.

**What switching does to jobs.** Jobs are not moved between Redis and the table. Jobs still waiting in Redis when the backend
restarts with Redis off are not run until Redis mode is on again (the page shows these counts before you switch); jobs in the
table wait the same way when Redis mode comes back. Switch when the queues are empty, or accept that delayed emails wait.

**What Redis off gives up:** realtime events and "online now" work only inside one backend process, so a second backend
instance would not deliver pushes raised by the first (run one instance, or leave Redis on); job pick-up from another instance
is up to 30 s later than BullMQ; counters and jobs cost database round trips instead of Redis commands.

## Email and fan-out options

| Queue | Worker | Attempts | Backoff | Concurrency | Notes |
|---|---|---|---|---|---|
| `email` | `EmailProcessor` | 5 | exponential from 10s (10, 20, 40, 80s) | 1, limiter 2 jobs/s | Resend allows 2 req/s |
| `fanout` | `FanoutProcessor` | 3 | exponential from 2s | 5 | writes the `notifications` row, then pushes over the socket |

Retention: completed jobs 24h (max 10k); failed jobs 7 days (max 5k). Redis cannot grow
without limit, and failures stay visible for a week.
Stall settings: `lockDuration` 30s, `stalledInterval` 120s (was 30s), `maxStalledCount` 1; `drainDelay` 60s (BullMQ default 5s)
so an idle worker wakes once a minute instead of every five seconds. A new job still wakes a blocked worker at once.
`QUEUE_BACKOFF_MS` (optional env) overrides the retry base delay; tests only.

## Idempotency keys

The job id is `<kind>-<sha256(key)[0..32]>`; enqueueing an existing id is ignored, so the
same logical job runs once. No token, code or address appears in the id.

| Job | Key |
|---|---|
| verification / approved-verify email | token |
| password reset OTP | address + code |
| welcome email | address |
| new-content email | content link + recipient |
| fan-out notification | user + type + optional `idempotencyKey` (4th arg to `notify`; callers that omit it get one notification per call) |

Role-change, approval, password-changed and security notices have no key (they can repeat
legitimately). The key is only remembered while the job is retained (24h completed, 7d failed).

## Permanent failures (no retry)

Invalid recipient address, template render error, Resend 4xx other than 408/429, SMTP 5xx,
and a fan-out whose user no longer exists. They throw `UnrecoverableError` and fail at once.

## Alerts

Every final failure, stall and worker error logs one JSON line at error level:

```
{"alert":true,"event":"job_failed","queue":"email","jobId":"password-reset-otp-3f...","attempts":5,"maxAttempts":5,"permanent":false,"reason":"provider down","template":"password-reset-otp","domain":"example.com"}
{"alert":true,"event":"job_stalled","queue":"email","jobId":"..."}
{"alert":true,"event":"worker_error","queue":"fanout","reason":"..."}
```

Alert on log lines containing `"alert":true`. Retries log `"alert":false,"event":"job_retry"` at
warn. Logs never contain message bodies, codes, links or full addresses (domain only).

## What to monitor

- Count of `"alert":true` lines per 15 min (any `job_failed` for `password-reset-otp` or
  `verification` is user-visible).
- `failed` count and `waiting` depth per queue (below), and a growing `waiting` with no
  `completed` = worker down or Redis unreachable.
- Redis memory (job payloads of reset/verification emails hold the code or link until removed).

## Inspect and retry

```bash
# counts for the email queue (prefix defaults to "bull")
redis-cli -u "$REDIS_URL" --scan --pattern 'bull:email:*' | head
redis-cli -u "$REDIS_URL" ZCARD bull:email:failed
redis-cli -u "$REDIS_URL" ZRANGE bull:email:failed 0 -1
redis-cli -u "$REDIS_URL" HGET bull:email:<jobId> failedReason
```

Retry a failed job from a Node shell in `apps/backend`:

```bash
node -e 'const {Queue}=require("bullmq");const q=new Queue("email",{connection:{url:process.env.REDIS_URL}});(async()=>{for(const j of await q.getFailed(0,50)){console.log(j.id,j.failedReason);await j.retry();}await q.close()})()'
```

Fix the cause first (provider key, bad address). Do not retry permanent failures.

## Known limits

- A stalled email re-queued after the first worker already handed it to the provider can
  send twice (at-least-once delivery); this is rare and bounded by `maxStalledCount` 1.
- Shutdown closes workers and queues via Nest (`app.close()`); SIGTERM handling needs
  `app.enableShutdownHooks()` in `main.ts`.
- Scheduled jobs (expiry checks, retention purges, invoices, parsing) are later tasks and will
  reuse these options.

## Notifications (TASK-021, PRD-041)

One service decides, per notification and channel, whether to send now, defer or skip, and
writes a `notification_deliveries` row for every decision. Code:
`apps/backend/src/modules/notifications/application/services/notification-dispatcher.service.ts`.
The event catalogue and the policy defaults are in `packages/types/src/notifications.ts`.

| Channel | Rule |
|---|---|
| In-app | Always on, every event. Row `delivered`. |
| Email | Member preference, else the catalogue default. Critical events ignore the preference, quiet hours and the cap. |
| WhatsApp | Explicit opt-in AND a confirmed number, else `skipped:opt_out`. Then the member's choice, then `skipped:no_provider` (no provider is integrated, OPEN-18). |

Decisions on the delivery row (`status` / `reason_code`):
`delivered` (in-app), `queued` (email job exists), `queued:quiet_hours` (delayed job, `scheduled_for` =
when the window ends), `sent` / `failed` (set by the email worker; `attempts`, `error_summary` without
addresses or numbers), `skipped:preference_off | frequency_cap | no_provider | opt_out | no_address`.

**Quiet hours** (default 21:00 to 08:00 Asia/Kolkata, per member): a non-critical email becomes a BullMQ
job with `delay` = time until the window ends, on the same `email` queue, with job id
`notify-email-<sha256(delivery id)>` (so it is enqueued once). Nothing sleeps. Delayed jobs sit in Redis
until due; they are covered by the same retention, attempts, backoff and alert lines as every email.
**Daily cap** (default 3): non-critical email plus WhatsApp per member per local day, counted from queued,
sent and delivered rows under a per-member advisory lock. In-app is not counted.

**Which emails go through it.** Event emails from `notify()` (forum reply, blog comment, certificate) use
the generic `event-notice` template: fixed subject per event, body says that something happened, never what.
The approval, role-change and security-alert emails still come from the same `EmailQueueService` methods
(signatures unchanged) but resolve the member by address and go through the dispatcher; if the address is
not an account they are enqueued as before. **Verification, approved-verify, welcome, password-reset OTP and
password-changed emails never go through the dispatcher** (security-critical): same job ids, options, no
delay, no delivery row.

Policy configuration (all optional env, defaults from Document 1 section 10.3, owner approval pending):
`NOTIFY_DAILY_CAP`, `NOTIFY_QUIET_START`, `NOTIFY_QUIET_END`, `NOTIFY_TIMEZONE`.

Failure behaviour: a dispatch failure after the in-app row is saved is logged (`Dispatch failed`) and not
retried (a retry would insert a second in-app row). Updating the delivery row after a send never fails the
email job. `notify(..., { critical: true })` marks one message critical (interview within 24 h, offer expiring
within 48 h) for the later v2 senders.

Retention: purge `notification_deliveries` by `created_at` (indexed). No purge job exists yet.

Known gaps (follow-ups): digests are stored (`digest_frequency`) but not sent, so members who choose a digest
still get individual emails when they switch an event's email on; a deferred email is not re-checked against
preferences when it comes due; new-content announcements (`ContentAnnouncementService`) are unchanged and
ignore preferences, the cap and `marketing_opt_in`; the 24 h / 1 h interview reminders and badge-expiry
reminders need the scheduled-jobs work.
