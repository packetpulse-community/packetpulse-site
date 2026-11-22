# PacketPulse: rules for every session working in this repository

## 1. The final requirements (read before building anything)

The **four documents in the owner's folder are the only final requirements**:

`/home/hackycoder/Downloads/PacketPulse-2.0-20261017T113443Z-1-001/PacketPulse-2.0/PcktP_17-Oct-docs/`

| File (use the `.md` version) | What it decides |
| --- | --- |
| `PacketPulse 2.0 — 1. Product Guide Vision, Requirements, Decisions.md` | Vision, PRD requirements, DEC decisions, OPEN questions with recommended answers, section 10 default values |
| `PacketPulse 2.0 — 2. Design System and UX Guide.md` | DES rules, tokens, typography, layout, cards, states, writing rules, accessibility |
| `PacketPulse 2.0 — 3. Users, Screens and Page Flows.md` | Roles, information architecture, the 46 screens (SCR), workflows (WF), state models |
| `PacketPulse 2.0 — 4. Delivery Plan and Developer Handoff.md` | Milestones, TASK register with acceptance criteria, API capabilities, TEST register |

Everything else is **reference or analysis only**: the prototype `PacketPulse 2.0.html`, `packetpulse-tokens.css`, the moodboard, card-system and colour-system pages, the inspiration images, the 16 Oct documents A to F, and every file under `docs/research/`. If any of them disagrees with the four documents, **the four documents win**. Do not treat reference files or our own research docs as requirements.

## 2. Before you start a task

1. Read the task's row in Document 4 (acceptance criteria, tests), every PRD, DEC, OPEN, SCR, WF, API and TEST id it cites, and the Document 2 rules that apply (DES, tokens, layout, states, copy). Read the text; do not rely on a summary, a brief, or memory.
2. Write a short **requirements trace** at the top of your plan or report: each requirement id, the exact value or rule it states (quote numbers and field lists verbatim), and where in the code it is satisfied.
3. If the documents and the task brief disagree, **the documents win**: follow them and say so. If a value is marked **[REVIEW]** or the OPEN item is not yet approved, use the recommended default, label it as a default, and list it as an owner decision. Never write that something is an "owner decision" unless the documents or the owner said so.
4. Do not invent requirements, narrow a requirement (for example drop a field or a file type), or add a requirement the documents do not contain. If you think a requirement is wrong, build what it says and raise the concern.

## 3. Definition of done (adds to Document 4's rule)

A task is not finished until the report contains:
- the requirements trace from section 2 with a row per requirement id, marked Met, Partly met (what is missing) or Not met;
- for screens: a check against the SCR entry in Document 3 (content, actions, rules, states, sample copy) and the Document 2 page rules, with a screenshot in light and dark and at 375 px;
- for rules with numbers (attempts, lengths, limits, periods): a test that asserts the document's value.

The lead verifies this trace independently before calling anything done. "Tests pass" and "builds pass" are necessary but are not evidence that a requirement is met.

## 4. Project rules that always apply

- Commits are authored by the repository owner only. **Never add a Co-Authored-By line or any Claude or AI attribution** to commits or pull request text.
- Never push, open or merge pull requests, or switch branches unless the owner says so. The deploy branch is `feat/platform-mode-supabase`.
- Use only the local Docker Postgres (`localhost:5433`) and Redis (`localhost:6380`) for tests and development. **Never use `apps/backend/.env`**: it points at the remote Supabase database.
- Backend end-to-end tests run under `flock /tmp/packetpulse-e2e.lock`; web builds run under `flock /tmp/packetpulse-web.lock`. See `docs/ops/environments.md`.
- Only one session at a time changes the Prisma schema. Add files to commits by explicit path.
- Run the real builds (`next build`, `nest build`), type checks and lint before reporting done.

## 5. Owner decisions and working agreement (recorded 22 Nov 2026)

These come from the owner and apply to every session.

**Process after every task**
- `apps/backend/.env` is the **live production** configuration. Never run anything with it (tests, dev servers, `prisma migrate`, scripts). Only the local Docker database may be used.
- Never run `prisma migrate deploy` against production. When a task adds a migration, the report **names each migration**. The owner applies it to the live database by hand, then tells the lead to push. Do not push before that.
- Any new environment variable, secret or setting the owner must add goes into `apps/backend/.env.example` or `apps/web/.env.example` with a comment (what it does, default, where to set it) **in the same commit that introduces it**.

**Approvals (22 Nov 2026)**
- The recommended answer for every OPEN item in Document 1 section 10 is approved as the default (OPEN-01 forest primary; OPEN-02 name in Inter semibold now, no image logo tile; OPEN-03 to OPEN-21 as recommended). Counsel is still to confirm the legal ones (OPEN-06, 07, 20, consent wording); build to the recommended value and keep the counsel note.
- Where something is **not** decided in the documents, do the best suggestion, then mark it **"Applied best suggestion, awaiting owner review"** in the report and in `docs/research/15-ui-ux-alignment-review.md`. Never present it as an owner decision.
- Fresher or Experienced (PRD-002): **Fresher** = under 1 year of experience, an intern, a student, or project-work experience only; **Experienced** = everyone else. For existing members: `student` maps to Fresher, `junior`, `mid`, `senior`, `lead` map to Experienced, shown once for the member to confirm.
- Admin approval of new members is a switch: feature flag `onboarding.instant_access`, default off (approval stays). Built; do not change the default.
- Multi-lingual: English is the default; the product must support more than one other language through translation files, not only Hindi. Legal and consent texts stay English until counsel approves a translation.
- No illustrations are required. Do not use the supplied illustration, moodboard, card-system or prototype assets, or copy anything from them. Reference files exist only for analysis.
- TASK-004 restore drill is **deferred by the owner** (not needed at this scale). The backup workflow stays; it needs its secrets only if the owner turns it on.
- TASK-001, TASK-002, TASK-006 are approved by the owner (no second engineer is available).
- M4 to M6 work is paused until the recovery steps 1 to 6 in the Doc 15 plan are done.

**People (for owner fields in documents)**: Jignesh Ameta, Product Engineer, community lead and tech lead; Karthik Binzade, Analyst, community lead and design lead (research and documentation). Product lead and operations lead were not named: Jignesh Ameta until told otherwise (assumption).
