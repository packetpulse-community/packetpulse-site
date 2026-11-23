# 08. v2.0 Execution Tracker (Document 4 checklist)

Part of the [research pack](00-index.md). This is Document 4's task register with a status and evidence for every task, in Document 4's own milestone order (M0 to M9). It replaces the earlier re-sliced plan in Docs 06 and 07 as the driver: **work follows Document 4**. Status words are Document 4's: **Open**, **In progress**, **Blocked** (blocker named), **Done** (acceptance criteria met with evidence, tests passing). Nothing is Done yet: no task has had its listed tests and the second-person review.

Evidence is from the repository at the head of `feat/2.0-stabilise`. Paths and findings refer to [Doc 02](02-gap-analysis.md) and [Doc 04](04-existing-project-deep-analysis.md).

## Where we are

| Milestone | Tasks | In progress | Open | Blocked |
| --- | --- | --- | --- | --- |
| M0 Audit and baseline | 6 | 5 | 0 | 0 |
| M1 Foundation | 11 | 11 | 0 | 0 |
| M2 Design system and shell | 4 | 4 | 0 | 0 |
| M3 Identity, profile, community | 6 | 6 | 0 | 0 |
| M4 Learn and practice | 4 | 1 | 3 | 0 |
| M5 Prove and verify | 3 | 1 | 2 | 0 |
| M6 Careers | 8 | 0 | 8 | 0 |
| M7 Operations | 6 | 3 | 3 | 0 |
| M8 Release | 6 | 3 | 3 | 0 |
| M9 Improve | 2 | 0 | 2 | 0 |
| **Total** | **56** | **34** | **21** | **0** |

**Next in Document 4 order:** close M0 (TASK-001, 002, 006 need your approval or a second reviewer; TASK-003 and 005 are doable now; TASK-004 is blocked on hosting access), then start M1 with TASK-008 (permission engine), which almost everything else depends on.

## M0 Audit and baseline

| Task | Status | Evidence and what remains |
| --- | --- | --- |
| TASK-001 Audit repo, data, hosting; DEV-01 to DEV-10 | Approved by owner | Audit and DEV answers in Docs 02, 04, 11 (102 endpoints, 43 pages). **Approved by the owner 22 Nov 2026**; no second engineer is available (waived) |
| TASK-002 Gap analysis, doc update, threat model, data map | Approved by owner | Every PRD and SCR classified (Doc 02, Doc 15); threat model and data map (Doc 10). **Approved by the owner 22 Nov 2026**. The owner may still restate stack wording in DEC-021 and DEC-032 |
| TASK-003 Environments and secrets | In progress | Done: e2e suite refuses any non-local database (`apps/backend/test/require-local-db.cjs`, verified against the remote host); `docs/ops/environments.md` and README list the four environments and every variable; `.env.example` files updated. Remaining: create real preview and staging environments so "staging never reads production data" is true in practice |
| TASK-004 Backups and recovery drill | Deferred by owner (22 Nov 2026) | Backup and restore-drill scripts, a daily encrypted backup workflow and a local drill exist. The owner deferred the restore drill on 22 Nov 2026 (not needed at this scale). Doc 1 s8 lists a tested restore as an MVP blocker, so this is an owner waiver. Supabase free has no automatic backups: production has none until the owner adds the backup secrets (see `apps/backend/.env.example`) |
| TASK-005 Logging, error tracking, uptime, alerts, incident process | In progress | Done: `docs/ops/incident-process.md` and `docs/ops/monitoring.md` (owners left as placeholders); a `Server-Timing` header (`db;dur=..;desc="n queries", app;dur=..`, on outside production, off in production unless `SERVER_TIMING=true`) so the browser Network panel shows where each request spends time. Remaining: name the owners, set up an uptime check on `/api/health`, add error tracking and alert routing, then inject a test error (TEST-009) |
| TASK-006 Authentication review and decision (OPEN-13) | Approved by owner | Decision record Doc 09. **Approved by the owner 22 Nov 2026**. Unblocks the password policy (12 characters, breach check, no complexity; R5) and TASK-044 |

## M1 Foundation

| Task | Status | Evidence and what remains |
| --- | --- | --- |
| TASK-007 Migrations and background work | In progress | Done (TEST-009): `apps/backend/scripts/check-migrations.sh` rehearses every migration on a throwaway database from empty and over fixture data, detects schema drift, and runs in CI as a blocking step; every existing migration is reviewed for risk (`docs/ops/migration-review.md`); procedure written (`docs/ops/migrations.md`). Remaining: **nothing applies migrations on deploy** (see the deploy warning below), run the rehearsal against a copy of the real Supabase data, and decide on a Render pre-deploy command |
| TASK-008 Permission engine | In progress | Done: route inventory ([Doc 11](11-route-inventory.md)) and a data-driven permission matrix e2e test that discovers routes from Nest metadata (TEST-005, TEST-006). It found and fixed two real gaps: quiz authoring routes with no permission check, and unapproved blog posts readable publicly by id or slug. Remaining: resource and state rules (for example "own company only"), and the admin and identity areas' per-route rules as they grow |
| TASK-009 Sessions and step-up | In progress | Done (SEC-05, TEST-007): members signed out after 30 days idle; staff after 30 minutes idle and 8 hours absolute; enforced on refresh, limits configurable by env. Quiet refresh: a visible tab renews the session about every 10 minutes (one extra refresh call per active tab per 10 minutes), and a failed refresh clears the stale presence cookie. Remaining: step-up (reason plus a fresh code), and the unenforced `sessionTimeoutMinutes` admin setting |
| TASK-010 Validation and error format | In progress | Done (TEST-011): a global exception filter gives every error one body `{ statusCode, code, message, fields?, requestId? }` with stable codes; validation errors list each failing field; 5xx errors never expose stack, paths, SQL or internal messages; Prisma errors map to CONFLICT or NOT_FOUND without naming models; the maintenance flag still works; shared `ApiErrorBody` type and typed readers in the web client. Web side done: `shared/api/form-errors` (`mapServerFormError`, `applyServerFormError`, 6 unit tests) puts the `fields` list inline on the blog, recording, resource, settings, forum thread, profile, password, login, register, forgot-password and category forms; the first failing field takes focus, unknown paths fall to the root alert (`role=alert`), and fields without an inline slot (select/checkbox) report via the root alert. Web unit tests 200 pass, tsc/eslint/`next build` clean. Remaining: quiz forms (owned by the quizzes work) |
| TASK-011 Web security hardening | In progress | Done: security headers and a report-only CSP on the web app, CSRF assessment (`docs/ops/web-security.md`), secret scanning in CI (no leaks in 73 commits). Remaining: enforce the CSP, and dependency findings: `pnpm audit` reports 36 high and 7 critical (next, tar, proxy-addr, multer, nodemailer, body-parser and others) that need framework upgrades |
| TASK-012 Field-level protection | In progress | Done (TEST-034): a declarative field policy (one table entry per sensitive field, built so the later recruiter and date-of-birth rule is one more entry) and a test that calls every GET route as a member, moderator, instructor and anonymously and fails if another account's email, WhatsApp number, last login, token hashes, IPs or user agents appear. It found and fixed two leaks (public certificate verification and the public log endpoint). Remaining: apply it to the v2 fields as they are added (date of birth, CTC, notes) |
| TASK-013 Rate limits and bot protection | In progress | Done (TEST-013): Cloudflare Turnstile verification on register, login, forgot-password and verify-otp (off until a secret key is set; fails closed), widget in the web forms, and `TRUST_PROXY` is now configurable with the default unchanged. Remaining: the owner must set the Turnstile keys together and measure and set `TRUST_PROXY` for Render behind Vercel (`docs/ops/bot-protection.md`); allow Cloudflare in the CSP before enforcing it; rate limits on uploads and search |
| TASK-014 Private file pipeline | In progress | Done (TEST-012, backend): signed direct upload, type and size checks, signature scan, 60-second signed download links, an access log that records every open and every denied attempt, one `canOpen` policy (owner, admin, super_admin), non-owners get 404. Remaining: a real antivirus (the default scanner only checks file signatures), the web upload form, recruiter access after forwarding, retention deletion, and a private bucket created in Supabase |
| TASK-015 Append-only audit log | In progress | Done (TEST-008): `reason` column; database trigger blocks UPDATE and DELETE (still allows the foreign-key SET NULL when an actor is deleted); entries written for clean-data, settings changes and admin creation (the last still needs wiring); reason required for clean-data and user deletion, and the web delete dialog now sends it. Remaining: wire `logAdminRegistered` into the register-admin route; reasons for moderation and verification decisions as those features arrive; clean-data has no web screen yet |
| TASK-016 Background work, reliable hand-off | In progress | Done (TEST-009): explicit retries with backoff, idempotency keys so the same job is not sent twice, permanent failures do not retry, bounded retention, structured alert log lines for final failures and stalls, graceful shutdown. Remaining: an alert rule that matches the log line (TASK-005), scheduled jobs for expiry and retention (later tasks). Known risk: a stalled email job that is re-queued can send twice if the first worker had already handed it to the provider |
| TASK-017 Build, test, release pipeline | In progress | Done: secret-scan job (blocking), dependency-audit job (report-only), migration check step (blocking). Remaining: mark the jobs as required checks in GitHub branch protection (a repository setting), run the workflow once, make the audit blocking after the dependency fixes |

## M2 Design system and shell

| Task | Status | Evidence and what remains |
| --- | --- | --- |
| TASK-018 Design tokens and component library | In progress | Done (22 Nov): fonts really loaded, module scoping, container 1160/1320, radius scale with a regression test, PageHeader, cards, DataTable, ChartFrame, Stepper, leave-guard, showcase. Remaining: every state of every component; adoption on landing, dashboard, onboarding, profile, auth; TEST-036 |
| TASK-019 App shell and navigation by role | In progress | Done (TEST-006 front-end side): one typed navigation model, `navigationFor(user)`, drives the sidebar, admin sidebar, command palette and a mobile bottom bar from permissions and roles (items a person cannot use are not rendered); breadcrumbs from a route-title registry, never raw ids; deep links survive sign-in through `/login?next=` with only same-site paths accepted; denied admin pages explain themselves instead of redirecting silently, and moderators can reach the moderation lists they may use. 66 new unit tests. Remaining: Mentor and Recruiter navigation once those roles exist |
| TASK-020 States and accessibility baseline | In progress | Done: not-found, error and global-error screens (no technical detail, a reference code), loading skeletons, shared `EmptyState` and `ErrorState` used on the main list pages, an accessible `Dialog` (focus trap, portal, labelled, scroll lock, one at a time) used for the category delete in place of the browser `confirm()`, a skip link, one `main` landmark per page, focus moves to the page heading after navigation, and reduced motion is honoured. Also done: shared `EmptyState` on the admin recordings, resources, blog posts, quizzes and forum lists, certificates, admin logs and the activity chart; shared `ErrorState` with retry on the admin users, recent users and recent activity tables; forms show inline per-field server errors (TASK-010). Remaining: quizzes screens and notifications were out of this batch's scope, Packet Lab inline hints and the remaining toast-only mutation errors stay as they are, and a real screen-reader pass (TASK-050) |
| TASK-021 Notification service | In progress | Done (TEST-032): a central dispatcher decides every channel per notification and writes a delivery-log row for each decision; in-app always on; email follows the member's preference; quiet hours (default 21:00 to 08:00 IST) defer non-critical email as a delayed job; critical events (security alerts) pass at any time and cannot be switched off; at most 3 non-critical messages per member per day; WhatsApp needs an explicit opt-in and a confirmed number and records `skipped:no_provider` (no provider integrated); preferences and inbox API (API-038, API-039) and the pages `/settings/notifications` (SCR-037) and `/notifications` (SCR-013). Remaining: choose and connect a WhatsApp provider (OPEN-18), sender-domain authentication, sending digests, owner approval of the OPEN-04 values |

## M3 Identity, profile and community

| Task | Status | Evidence and what remains |
| --- | --- | --- |
| TASK-022 Registration and email code | In progress | Done (22 Nov): Join form takes Fresher/Experienced and date of birth (under 18 creates no account); 6-digit code (10 min, 5 attempts, resend cooldown); LinkedIn pattern; 10-digit Indian WhatsApp. Remaining: passkey option; browser walk-through; owner applies migration `20261122100000_candidate_type_required_details` |
| TASK-023 Onboarding and required details | In progress | Done (22 Nov): PRD-003 field set with Fresher/Experienced branching, ordered missing list, `applyBlocked` fact for M6, resumable flow, existing members not forced and confirm their proposed type once. Remaining: dashboard must render the confirmation and summary; apply-blocking needs M6; browser walk-through |
| TASK-024 Resume upload and parsing | In progress | Done (22 Nov): DOC added (isolated `word-extractor` 1.0.4, VBA-project DOCs refused, manual fallback), completeness and recruiter-readiness cards. Remaining: real storage upload run; browser walk-through |
| TASK-025 Profile, consent, privacy | In progress | Done: versioned consent records at registration with a member-visible history and re-capture on policy change; profile visibility controls enforced server-side through the field policy; screens on Grove tokens. Migration `20261121150000_consent_privacy`. Remaining: owner-approved policy texts, withdrawal rules per counsel |
| TASK-026 Community Q&A, guidelines, reputation | In progress | Done: thread modes (question and discussion), accepted answer (asker or moderator, one per thread), report flow with a moderator queue API and audit entries, versioned guidelines, append-only reputation ledger shown as text and number; screens on Grove tokens. Migration `20261121190000_community_qa_guidelines_reputation`. Remaining: moderator queue UI (TASK-043), owner review of the points table and guideline text |
| TASK-027 Skill taxonomy and suggestions | In progress | Done: versioned taxonomy (domains, skills, levels, aliases) with starter seed, suggestion queue, admin management with audit entries, member skill picker on the profile, public read API. Migration `20261121120000_skill_taxonomy`. Remaining: owner review of the starter taxonomy, browser check of the two pages by a person |

## M4 Learn and practice

| Task | Status | Evidence and what remains |
| --- | --- | --- |
| TASK-028 Content catalog and publishing flow | In progress | Resources and recordings with approval flags; no Draft, In review, Published, Archived states |
| TASK-029 Enrollment and progress | Open | None |
| TASK-030 Labs and review | Open | No labs. Packet Lab (merged in PR 1) is hands-on practice but is **not** the PRD-020 lab (root cause, evidence, fix, reviewer scoring); a decision is needed on how it relates to M-08 |
| TASK-031 Mentoring requests | Open | No mentor role |

## M5 Prove and verify

| Task | Status | Evidence and what remains |
| --- | --- | --- |
| TASK-032 Assessment engine | In progress | Done (22 Nov): for new quizzes 3 attempts per 90 days, 7-day retake gap, 70% pass mark (60 to 80), randomised pool at least twice an attempt, honesty statement, per-answer autosave with resume, weak topics without correct answers, 24-month validity with a 60-day reminder, admin extra time with audit, the SCR-034 flow. Existing quizzes keep their limits until edited. Remaining: browser check of dark mode, locked screen, extra-time panel and timer announcements; evidence link (M5); include extra-time grants in the data export |
| TASK-033 Evidence submission and review | Open | Only self-entered `UserCertification` rows |
| TASK-034 Badge lifecycle, public verification page | Open | A public certificate verifier exists (precursor); no labels, expiry, revoke flow |

## M6 Careers

| Task | Status | Evidence and what remains |
| --- | --- | --- |
| TASK-035 to TASK-042 (company onboarding, positions, applications, screening and forwarding, payments, offers and invoices, recruiter dashboard, interviews) | Open | Nothing exists: no Company, Position, Application, Offer, Interview or Invoice model; no Recruiter role; no payment provider |

## M7 Operations

| Task | Status | Evidence and what remains |
| --- | --- | --- |
| TASK-043 Operations queues and moderation | In progress | Moderator actions on threads, activity log. Missing: reports queue, reasons, appeals by a different admin, service levels |
| TASK-044 Admin security | Open | No MFA, step-up, break-glass or access review; admin created by a shared secret (S-4) |
| TASK-045 Analytics events and funnel | Open | No analytics provider found; admin analytics page shows counts |
| TASK-046 Data rights and retention | In progress | Done: member data export (background job, private file, 7-day availability window (Document 3 SCR-038) with a 5-minute signed download link, audit entry), account deletion with a 30-day grace period and password re-entry, scheduled erasure that also removes the Supabase login (fixes S-5) and staff delete-user now erases instead of cascading (D-2), retention schedule as code plus `docs/ops/data-retention.md`, admin read-only request list, settings page. Remaining: counsel review of retention periods and the erase/keep table; a real Supabase-mode run of the login removal (tests use a fake) |
| TASK-047 Feature switches and policy screens | In progress | Done: typed flag registry, guard, admin and public endpoints with audit entries and reasons, enforcement on forums, quizzes, resources, files, blogs, sign-up and email, an admin Feature switches page; flags are now stored durably in the database (migration `20261121170000_onboarding_email_code_feature_flags`), Redis is only a cache. Remaining: policy screens, owner review of the flag list |
| TASK-048 Integrations (ClickUp, n8n) | Open | Not started; waits for OPEN-12 scope |

## M8 Release and M9 Improve

| Task | Status | Evidence and what remains |
| --- | --- | --- |
| TASK-049 Staged rollout of existing members | Open | Needs TASK-004 and TASK-017 first |
| TASK-050 Accessibility and device pass | In progress | Done: axe-core component scan in the unit tests and a route scan runner; every scanned page, in light, dark and 375px, reports 0 violations; `docs/ops/accessibility.md` with a manual checklist. Remaining: a real screen-reader and device pass by a person, which automation cannot replace |
| TASK-051 Localization | In progress | Done (22 Nov) for the shell: translation-file i18n with English default and Hindi first (any further language = one JSON file), language switch with announcement, formatters for dates and Indian digit grouping, `docs/ops/i18n.md`. Remaining: every other feature's strings, Hindi native review, owner decision on per-request rendering (every route is now dynamic) |
| TASK-052 Hide from companies | Open | Depends on M6 |
| TASK-053 Recruiter reminders and status messages | Open | Depends on M6 |
| TASK-054 Public trust pages | In progress | Done (22 Nov): community guidelines page and a draft Fees page (SCR-002) behind the `pages.fees` switch (off by default, no prices). Remaining: Fees wording review, How verification works page, trust-page links from badges, privacy and terms are placeholders |
| TASK-055 AI drafting behind review gates | Open | None |
| TASK-056 Post-launch monitoring | Open | Depends on TASK-005, TASK-045 |

## Work done beyond the register (needs your decision)

| Item | Why it matters |
| --- | --- |
| Packet Lab and the Tools section (PR 1, merged) | Not in Document 4 or the module map. It overlaps M-08 Practice and replaces the simulated Network Tools; it needs a DEC to sit in the module inventory (see Doc 01 s5) |
| Reset-token and reset-code fixes (this branch) | Closes findings S-2 and S-3; counts toward TASK-013 and TASK-009 |
| `test/security-regressions.e2e-spec.ts` | First of the TASK-008 and TASK-013 tests |

## Follow-ups raised by the parallel sessions (14 commits)

| Item | Why | Task |
| --- | --- | --- |
| ~~Web admin screens must send a `reason`~~ Done for user deletion; the web app has no clean-data screen | The backend returns 400 without a reason | TASK-015 |
| ~~Wire `logAdminRegistered` into the shared-code admin signup~~ Done (admin signup now writes an `admin_registered` audit entry) | The audit helper exists but the identity route does not call it yet | TASK-015, TASK-044 |
| Remove or enforce the `sessionTimeoutMinutes` setting | Session limits now come from env variables; the admin field still does nothing | TASK-009, TASK-047 |
| Upgrade vulnerable dependencies (36 high, 7 critical) | Currently report-only in CI; blocking would fail every pull request | TASK-011 |
| Mark `secret-scan` and `dependency-audit` as required checks | A failed check only blocks release if branch protection requires it (GitHub setting) | TASK-017 |
| Per-account login lockout can lock a real member out for 15 minutes | Accepted trade-off of lockout; window and count are env-tunable (`LOGIN_MAX_FAILURES`, `LOGIN_LOCK_MINUTES`) | TASK-013 |
| `JWT_REFRESH_EXPIRES_IN` is no longer read | Refresh lifetime is now `SESSION_*` variables; old `.env` files still validate | TASK-009 |
| Next dev creates `apps/web/AGENTS.md` and `CLAUDE.md` | Untracked generated files; set `agentRules: false` in `next.config.mjs` if unwanted | none |
| Settings screen marks every unenforced setting "Saved, but not active yet" | Mitigates threat T-12 until each setting is enforced; remove the note per setting as it becomes real | TASK-047, TASK-009 |
| Real antivirus for uploads, private Supabase bucket, web upload form | The pipeline is built and tested but nothing in the UI uses it yet | TASK-014, TASK-024 |
| Alert rule for `alert:true` job logs | The jobs now emit alertable log lines; nothing is listening yet | TASK-005 |
| Test hygiene: run backend e2e suites one session at a time | Several sessions running the suite at once share one database and Redis and cause false failures | none |

## Migration status (20 Nov 2026)

`20261116100000_audit_log_append_only` and `20261116175303_private_files` were applied with `prisma migrate deploy` to the Supabase database that `apps/backend/.env` points at (the `aws-0-ap-northeast-1` pooler, 109 users). `prisma migrate status` reports the schema up to date. Read-only checks afterwards: the 16 existing audit rows are intact, the `reason` column and the append-only triggers exist, and the two file tables exist. **If production uses a different Supabase project, it still needs the same two migrations** (the deploy warning below applies to it).

## Deploy warning (read before deploying the backend)

**Nothing applies database migrations on deploy** (`apps/backend/Dockerfile` starts the app only; `render.yaml` has no pre-deploy command). The current backend code needs two migrations that are not on the live Supabase database yet: `20261116100000_audit_log_append_only` (the audit `reason` column, new action values and the append-only trigger) and `20261116175303_private_files` (the file tables). Deploying this backend without running `prisma migrate deploy` first will make admin actions that write the audit log fail. Procedure: back up Supabase, then run `prisma migrate deploy` from a trusted machine against the **direct** (not pooled) connection, as in `docs/ops/migrations.md`, then deploy.

## Follow-ups raised by batch 3

| Item | Why | Task |
| --- | --- | --- |
| Set the Turnstile site and secret keys together | Setting only the secret key would lock everyone out of sign-in | TASK-013 |
| Measure and set `TRUST_PROXY` | The default is unchanged (trust everything); a wrong hop count either shares one IP limit between all visitors or re-opens spoofing | TASK-013 |
| Allow `https://challenges.cloudflare.com` in the CSP before enforcing it | The report-only CSP will otherwise block the widget | TASK-011 |
| Add `prisma migrate deploy` as a Render pre-deploy command | Needs a staging environment first | TASK-003, TASK-007 |

## Notes from batch 4 (15 commits)

- **Git history caveat:** the sessions share one git index, so the accessibility session's first commit (boundaries, skeletons, `motion.css`) landed inside another session's commit `e3f4304`, which is titled as a contrast-test type fix. The content is correct and builds pass; only that commit's title understates it. Later sessions must commit with explicit paths and check `git status` before and after.
- **Public pages:** signed-in visitors now see "Go to dashboard" on the hero and final call to action, "Open Network Tools" on the tools call to action, "Dashboard" in the footer, and a banner on the sign-in pages. The pages stay prerendered, and the first paint shows a same-size placeholder instead of either label.
- **Owner decision needed:** OPEN-01 (primary colour) unblocks switching the Grove theme on. Open `/design-system` on the preview to compare the current look with the Grove theme in light and dark.

## Notes from batch 5 and the dependency upgrades

- **A third migration is pending on the live database.** `20261120182751_notification_service` (preference, settings and delivery-log tables) is applied locally only. The backend must not be deployed before it is applied to every database it runs against (`docs/ops/migrations.md`).
- **API shape change:** `GET /notifications` now returns `{ items, unreadCount, page, pageSize, total }` instead of a bare array. Because Vercel and Render deploy separately, the web client accepts both shapes for now (commit `9af5880`); delete the array branch once both sides are live.
- **Dependencies:** nodemailer 6 to 10 and bcrypt 5 to 6 are done (the `tar` override is gone). The audit is now 0 critical and 2 high (zod 3 and one OpenTelemetry package, both deferred majors) and 19 moderate. After deploying, send one real test email and sign in with an existing account (the first checks nodemailer 10, the second verifies an old bcrypt 5 hash).
- **Open owner inputs for M2 to finish:** OPEN-01 (primary colour, switches the Grove theme on), OPEN-04 values, OPEN-18 (sender domain and WhatsApp provider).

## Notes from batch 6 and batch 7

- **Counts:** the M1 row was wrong before (all 11 M1 tasks were already started); now corrected. TASK-027 (skill taxonomy) is started.
- **TASK-032 assessment integrity:** attempt caps, retake gap, server deadline, expiry, certificate retention, attempt screen (SCR-034); fixes S-7, S-9, D-1.
- **TASK-010 / TASK-020 web:** shared empty and error states on admin lists, inline per-field server errors.
- **TASK-004:** backup and restore-drill scripts, daily encrypted backup workflow (skips without a secret), `docs/ops/backups.md` with a local drill result. Still blocked on owner: backup storage, secrets, and a real restore from the live database. Supabase is on the free plan (no automated backups), so this is the only backup.
- **TASK-005:** scheduled uptime probe (doubles as the Render keep-warm ping) and an owner contact table. Workflows have only been linted, never run on GitHub.
- **TASK-011:** CSP built per request with `CSP_MODE=report-only|enforce` (default report-only). Roll-out steps are in `docs/ops/web-security.md`.
- **TASK-014:** optional ClamAV scanner behind `FileScanner`, fail-closed. **TASK-015:** audit entries for category management and staff deletion of others' content, plus a test that fails when a privileged route writes no audit row. **TASK-016:** optional alert webhook for final job failures and stalls.
- **TASK-017:** the dependency audit is blocking through an expiring allowlist; release checklist and branch-protection steps written (the GitHub setting itself is for the owner).
- **Owner actions:** apply the `skill_taxonomy` migration (and the quiz-integrity one if not yet applied) before deploying the backend; set the branch-protection checks; set Turnstile keys and `TRUST_PROXY`; create the private Supabase bucket; flip `CSP_MODE=enforce` after a week of reports.

## Notes from M3 batch 1

- Migrations added: `20261121150000_consent_privacy` and `20261121170000_onboarding_email_code_feature_flags` (plus `20261121090000_audit_actions_categories_deletions` and `20261121120000_skill_taxonomy` earlier). All four must be applied to every database before the backend that uses them is deployed.
- Verified together: backend e2e 341 across 25 suites, web unit tests 370, `next build` 49 pages, migration rehearsal passes.

## Notes from M3 batch 2

- Migrations added: `20261121190000_community_qa_guidelines_reputation` and the data rights migration (see `apps/backend/prisma/migrations`). Apply every migration newer than `20261121120000_skill_taxonomy` to the database before deploying the backend.
- Verified together: backend e2e 400 across 29 suites, web unit tests 401, `next build` 53 pages, migration rehearsal passes.

## Notes from M3 batch 3

- Migrations added: the data rights migration (`20261121210000_data_rights`) and the resume migration. Apply every migration newer than `20261121120000_skill_taxonomy` to the database before deploying the backend.
- Verified together: backend e2e 453 across 31 suites, web unit tests 443, `next build` 54 pages, migration rehearsal passes, dependency audit gate passes (0 critical, 2 high allowlisted).
- **Policy review pack for the core admins:** [Doc 14](14-policy-review-pack.md). Their answers unblock DEC-035 and several M3 and M7 tasks.

## Owner decisions of 22 Nov 2026

Recorded in `CLAUDE.md` section 5 and in [Doc 15](15-ui-ux-alignment-review.md) section 2: production is the `.env` database and the owner applies migrations by hand after each task and then asks for the push; the restore drill is deferred; every OPEN recommended default is approved (counsel still to confirm the legal ones); forest primary and the name in Inter semibold; Fresher/Experienced rule; admin approval stays a switch (`onboarding.instant_access`, default off, already built); multi-lingual with English default; no illustrations and no use of the reference assets; M4 to M6 paused until recovery steps 1 to 6 are done.

## Recovery batch 1 (22 Nov 2026)

Verified independently: 15 commits, all authored by the owner, no attribution lines; backend e2e 469 across 31 suites; web unit tests 540; `next build` 54 pages; migration rehearsal and dependency audit gate pass. **Migration for the owner to apply before the next backend deploy:** `20261122100000_candidate_type_required_details`. Neither session viewed the new screens in a browser; see Doc 15 section 6.3 (F1 to F8).

## Recovery batch 2 (22 Nov 2026)

Verified independently: backend e2e 498 across 32 suites, web unit tests 621, `tsc`, `next build`, migration rehearsal and dependency audit gate pass; 16 commits, all authored by the owner, no attribution lines. **Migrations for the owner to apply (in order, before the next backend deploy):** `20261122100000_candidate_type_required_details` (batch 1) and `20261122140000_assessment_engine` (run the duplicate-answers check in Doc 15 F11 first). New feature switch `pages.fees` (off by default). Home, Dashboard, shell, wordmark, language switch and the assessment attempt flow are built; the open follow-ups are F9 to F16 in [Doc 15](15-ui-ux-alignment-review.md) section 6.3.

