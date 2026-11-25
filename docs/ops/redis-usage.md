# Redis usage: what talks to Redis, how often, and why a hosted Redis shows so many commands

Measured on 22 Nov 2026 against the **local Docker Redis only** (an isolated database number, backend started from an empty folder so `apps/backend/.env` was never loaded). Commands were counted with `redis-cli monitor`. A hosted Redis such as Upstash bills each command the app sends; commands that run inside a Lua script are one command, so they are excluded from the billable figure below.

## 1. Result in one line

An idle backend (no traffic at all) sends about **80 Redis commands a minute**, roughly **115,000 a day and 3.5 million in 30 days**. A normal request adds **0 to 3**. The cost comes from background job polling, not from requests.

## 1a. Redis mode switch and the polling fix (24 Nov 2026)

Two changes followed this measurement (owner request):

1. **Redis can be switched off at start.** `REDIS_MODE=off` (or the super-admin switch `infrastructure.redis`, applied at the next restart) makes the backend open no connection to Redis and send **0 commands**: jobs and sign-in counters use Postgres, realtime runs in-process. See `docs/ops/background-jobs.md` ("Redis mode") and `docs/ops/environments.md`. A test boots the app with `REDIS_URL` on a closed port and asserts a local Redis sees no new connection and no command.
2. **ON-mode polling fix.** All five workers now use `drainDelay` 60 s (BullMQ default 5 s) and `stalledInterval` 120 s (was 30 s). A new job still wakes a blocked worker at once; a test asserts a job added to an idle worker finishes in under 1.5 s.

Measured with the method in section 6 (isolated Redis database 11, empty working directory, e2e lock held, `monitor` for 62 s after 25 s of warm-up, `lua`-internal calls excluded), five workers (email, fanout, data-rights, resume-parse, assessments):

| | Commands per minute (idle) | By command | Per day | Per 30 days |
| --- | --- | --- | --- | --- |
| Before (drainDelay 5 s, stalledInterval 30 s) | **94** | 52 `EVALSHA`, 42 `BZPOPMIN` | about 135,000 | about 4.1 million |
| After (drainDelay 60 s, stalledInterval 120 s) | **40** | 20 `EVALSHA`, 20 `BZPOPMIN` | about 58,000 | about 1.7 million |
| Redis mode off | **0** | none | 0 | 0 |

The fix gives about 2.3 times fewer idle commands, less than the 5 to 8 times estimated in section 5: BullMQ still wakes each worker a few times a minute whatever `drainDelay` says. The "before" figure is the same build with the two old settings put back, not an older commit. The remaining 40 a minute is what only Redis mode off removes. In Redis mode off the idle cost moves to the database: about 3 indexed claim queries a minute per queue (15 to 30 s polling, a few of them skipped when a known job is due sooner) and one stalled check per queue every 2 minutes (counted from the code, not measured).

## 2. Idle cost: BullMQ

Five queues each run (the table lists the four measured on 22 Nov; the assessments queue adds about 14 a minute) a worker that waits on Redis (`BZPOPMIN`) and checks for stalled jobs (`EVALSHA`):

| Queue | Worker | Idle commands per minute (measured) |
| --- | --- | --- |
| email | `EmailProcessor` | 26 |
| fanout | `FanoutProcessor` | 26 |
| data-rights | `DataRightsProcessor` | 14 |
| resume-parse | `ResumeProcessor` | 14 |
| **Total** | | **80** (by command: 44 `EVALSHA`, 36 `BZPOPMIN`) |

Per instance: 4,800 an hour, 115,200 a day, about 3.5 million in 30 days, with nobody using the site. Two schedulers (resume sweep every 10 minutes, data-rights sweep every hour) add a negligible amount. Each running backend instance pays this separately; a deploy that briefly runs two instances doubles it for that time.

A queue with failing or delayed jobs costs more: on a shared dev Redis that held leftover failed email jobs the same idle backend sent about 1,400 commands a minute including script-internal calls. Failing jobs retry with backoff and each attempt is many commands.

## 3. Per request cost

| Request | Redis commands (measured unless noted) |
| --- | --- |
| Public reads (`/api/health`, `/api/categories`, `/api/blogs`) | 0 |
| `GET /api/auth/me` without a session | 0 |
| Failed login | 3 (`GET`, `INCR`, `EXPIRE` on `login:fail:*`) |
| Successful login (from the code, not measured) | 2 (`GET`, `DEL`) |
| Email code verify, resend, password-reset code (from the code) | 2 to 4 each (counters, cooldown `SET NX`, `TTL`) |
| Any route that checks a feature flag (from the code) | at most 1 `GET` per 5 seconds per instance, however many requests (5 s in-process cache, 60 s shared cache); 0 when cached |
| Realtime event (notification push) (from the code) | 1 `PUBLISH` per event |
| Realtime socket connect and disconnect (from the code) | 1 `SADD` on connect, 1 `SREM` on last disconnect |
| Admin presence count (from the code) | 1 `SCARD` or `SMEMBERS` |
| A queued job, enqueue to completion (**not measured**, estimate only) | about 10 to 25 |

The rate limiter (`ThrottlerModule`) uses in-process memory, not Redis. The Next.js dev server does not use Redis.

## 4. Why local dev can look like it hits a hosted Redis

`apps/backend/.env` currently sets `REDIS_URL` to the local Docker Redis, so a local dev server does not touch Upstash. Sources that do:

1. The deployed backend on Render, which runs 24 hours a day. The uptime workflow (`.github/workflows/uptime.yml`, every 10 minutes) also keeps the free instance from sleeping, so its idle polling never stops.
2. A terminal or an old `.env` that set `REDIS_URL` to the hosted URL.
3. More than one backend instance running at once.

To find out which: run `CLIENT LIST` against the hosted Redis and compare the client addresses with Render's outbound IPs and your own IP; or suspend the Render service for 10 minutes and watch the commands graph.

## 5. Options to reduce it (not applied)

| Option | Expected effect | Cost |
| --- | --- | --- |
| Long `drainDelay` (60 s instead of 5 s) and a longer `stalledInterval` on the five workers. A new job still wakes a blocked worker at once, so delivery speed is unchanged | **Applied 24 Nov 2026**: measured 94 to 40 commands a minute (section 1a) | `queue-config.ts` |
| Redis mode off (`REDIS_MODE=off`) | **Applied 24 Nov 2026**: 0 commands | Realtime only inside one instance; see background-jobs.md |
| Run workers only in one process or one instance | Divides idle cost by the instance count | Deployment setting |
| Use a Redis with no per-command billing (for example Render's own Redis in the same region, or a fixed-price plan) | Removes the per-command bill and a round trip to another region | Hosting change (DEC-023 needs an owner decision) |
| Remove the keep-warm ping | Lets the free Render instance sleep when idle (idle cost falls to zero while asleep) | First request after sleep takes 30 to 60 s |

## 6. How to repeat the measurement

Start the backend from an empty working directory so no `.env` is loaded, with explicit environment variables: local `DATABASE_URL` and `REDIS_URL` (use a spare database number, and check `CLIENT LIST` first: another session may already use it, which doubled the first attempt at the "after" figure. This measurement used `/11`), dummy secrets of the required length, `PLATFORM_MODE=docker`. Hold `flock /tmp/packetpulse-e2e.lock` so no test shares the Redis. Run `docker exec packetpulse-dev-redis-1 redis-cli monitor` for 60 seconds and count lines for that database number, ignoring the ones whose origin is `lua`.
