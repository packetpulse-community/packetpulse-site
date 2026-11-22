# Redis usage: what talks to Redis, how often, and why a hosted Redis shows so many commands

Measured on 22 Nov 2026 against the **local Docker Redis only** (an isolated database number, backend started from an empty folder so `apps/backend/.env` was never loaded). Commands were counted with `redis-cli monitor`. A hosted Redis such as Upstash bills each command the app sends; commands that run inside a Lua script are one command, so they are excluded from the billable figure below.

## 1. Result in one line

An idle backend (no traffic at all) sends about **80 Redis commands a minute**, roughly **115,000 a day and 3.5 million in 30 days**. A normal request adds **0 to 3**. The cost comes from background job polling, not from requests.

## 2. Idle cost: BullMQ

Four queues each run a worker that waits on Redis (`BZPOPMIN`) and checks for stalled jobs (`EVALSHA`):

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
| Long `drainDelay` (for example 60 s instead of 5 s) and a longer `stalledInterval` on the four workers. A new job still wakes a blocked worker at once, so delivery speed is unchanged | Estimated 5 to 8 times fewer idle commands; to be measured after the change | Small change in `queue-config.ts` and the processors |
| Run workers only in one process or one instance | Divides idle cost by the instance count | Deployment setting |
| Use a Redis with no per-command billing (for example Render's own Redis in the same region, or a fixed-price plan) | Removes the per-command bill and a round trip to another region | Hosting change (DEC-023 needs an owner decision) |
| Remove the keep-warm ping | Lets the free Render instance sleep when idle (idle cost falls to zero while asleep) | First request after sleep takes 30 to 60 s |

## 6. How to repeat the measurement

Start the backend from an empty working directory so no `.env` is loaded, with explicit environment variables: local `DATABASE_URL` and `REDIS_URL` (use a spare database number such as `/9`), dummy secrets of the required length, `PLATFORM_MODE=docker`. Hold `flock /tmp/packetpulse-e2e.lock` so no test shares the Redis. Run `docker exec packetpulse-dev-redis-1 redis-cli monitor` for 60 seconds and count lines for that database number, ignoring the ones whose origin is `lua`.
