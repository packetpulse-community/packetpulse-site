# 15. UI/UX alignment review: your 2.0 design requirements against what is built

Part of the [research pack](00-index.md). Written 21 Nov 2026 after the owner said the UI/UX had drifted from the 2.0 requirements. Everything here was checked this day: the requirement files were re-read in full, the reference prototype was rendered and clicked through in a browser, and the code was inspected. Judgements (the percentages) are mine and are marked as such.

## 1. The short answer

**The owner's concern is justified, and the cause is a process miss, not a decision.**

The colour values and the token system follow Document 2 exactly. But Document 2 is only one of the design sources. The owner also supplied a **working reference prototype** (`packetpulse-2.0/PacketPulse 2.0.html`, 32 screens), a **card system**, a **moodboard** and **inspiration images**. Document 3 says its screens are "built in the prototype (PV)". I never opened the prototype or any of the HTML files, so I never matched layouts, hero, dashboard, cards, header or module colours to them. What shipped is the **1.x layouts and copy dressed in 2.0 colours**. That is why it reads as "not what I asked for".

| Area | Alignment (my judgement) | Short reason |
| --- | --- | --- |
| Colour values, light and dark tokens, contrast | **High (about 90%)** | Hex-exact to Document 2 section 4; 77 contrast assertions pass |
| Accessibility baseline | **High (about 80%)** | axe scan 0 violations on every scanned page; skip link, focus ring, reduced motion; no human screen-reader pass yet |
| Navigation and shell | **Medium (about 60%)** | 232 px sidebar, role-based items, mobile bar, breadcrumbs, command palette; no workspace label, no language switch |
| States, dialogs, forms | **Medium (about 60%)** | Loading/empty/error/field errors adopted widely; no unsaved-changes warning, no multi-step indicator pattern |
| Components and cards | **Low to medium (about 40%)** | Buttons, chips, alerts follow the system; the card system (tinted hero cards, annotated tokens, stat cards) is not built |
| Typography | **Low (about 30%)** | Inter and JetBrains Mono are named but never loaded; the page renders in the system font |
| Module identities | **Very low (about 10%)** | The four module colours exist as tokens but `data-module` is used nowhere; every page is the same forest |
| Public landing page | **Low (about 25%)** | Still the 1.x hero, copy, illustration and "2000+" claim; not the prototype's loop story |
| Member dashboard | **Very low (about 15%)** | Still the 1.x stat tiles; no loop tracker, next step, checklist or completeness |
| Screens that exist at all | **Low (about 12 of 46)** | Learn, Practice, Assessments, Jobs, Applications, Reviews, Mentoring, Content, all Recruiter and most Admin 2.0 screens are not built yet (that is milestones M4 to M6) |

## 2. What the owner gave me, and what I used

| Source | What it is | Used? |
| --- | --- | --- |
| Doc 2 Design System and UX Guide v3.0 (17 Oct) | The rules: tokens, type, layout, components, states, writing | **Yes**, tokens and rules |
| Doc 3 Users, Screens and Page Flows | IA, page rules, 46 screens, 32 marked "built in the prototype" | Partly: used for routes and permissions, **not for layouts** |
| `PacketPulse 2.0.html` (reference prototype) | A working single-page app with 32 screens (dashboard, learn, practice, assessments, jobs, applications, community, thread, profile, recruiter, admin and more), light and dark, English/Hindi switch, command palette | **No. Never opened.** |
| `packetpulse-tokens.css` | The prototype's own token file | **No** (I re-derived tokens from Doc 2; values match, names differ) |
| `packetpulse-card-system.html` | One tinted "hero" card per module (Background 200, Border 300, Text 900) plus quiet white stat cards | **No** |
| `packetpulse-v2-moodboard.html` (13 Oct) | An earlier colour system and typography | **No** (and it conflicts with Doc 2, see section 3) |
| `Code/packetpulse-color-system.html` | Colour system page | **No** |
| `Designs/` images (cards with tinted heroes, donut and bar charts, blog list, pale-blue gradient card, palette board with four options) | Visual direction for cards and charts | **No** |
| `Designs/illustrations/` and `hero-illo.svg` | Illustration set | **No** |

## 3. Conflicts inside the owner's own files (a decision is needed)

These must be settled by the owner, because I cannot know which file wins.

| Item | Moodboard (13 Oct) | Doc 2 v3.0 (17 Oct) | Prototype tokens file | Built |
| --- | --- | --- | --- | --- |
| Brand forest | `#2F6B4F` | `#156152` | `#156152` | `#156152` |
| Recruitment | Amber `#D99A32` | Blue `#1D4F86` | Blue `#1D4F86` | Blue |
| Payments | Teal `#168C86` | Plum `#6F2A5F` | Teal `#0F766E` | Plum |
| Fonts | Instrument Sans and Neue Montreal | Inter, JetBrains Mono | Inter, JetBrains Mono | Named, **not loaded** |
| Logotype | Therilo / Goodly | Inter semibold until OPEN-02 is decided; mark = lime dot with forest ring | n/a | Old image logo on a dark tile |
| Success state | `#3FA65B` | `#176B35` | `#176B35` | `#176B35` |

My working rule was "the newest document wins" (Doc 2, 17 Oct). That is a reasonable default but it is a guess, and the prototype's tokens file disagrees with Doc 2 on Payments.

## 4. Gap list, with evidence

Each row: what the requirement says, what the reference shows, what is built, and the fix.

| # | Gap | Requirement and reference | Built today | Fix |
| --- | --- | --- | --- | --- |
| G1 | **Prototype never used as the layout reference** | Doc 3 section 4.1 marks 32 screens "PV" | Screens restyled in place on 1.x layouts | Treat the prototype as the visual spec for every screen; capture a screenshot per screen as the acceptance picture |
| G2 | **Fonts not loaded** | DES/Doc 2 section 5: Inter, JetBrains Mono, Noto Sans Devanagari | `--font-inter` is set to a system stack in `shared/styles/globals.css`; no font is downloaded | Load with `next/font` (self-hosted, `display: swap`), subset, preload |
| G3 | **Module identities unused** | Doc 2 section 4.2: each module has an accent; shell stays the same; `data-module` scopes it (prototype tokens file) | Tokens exist (`--module-*`), no screen sets a module | Add `data-module` wrappers: Community (forums, blogs), Learning (quizzes, resources, recordings, Packet Lab), Recruitment (later), Payments (later); module icon tint, progress and active-nav marker use it |
| G4 | **Card system not built** | Card system page: hero card = module tint 200 background, 300 border, 900 text, icon, one call to action; white stat cards beside it; corner arrow button | Plain bordered cards everywhere | Build `HeroCard`, `StatCard`, `ListCard` primitives to the page and use them on dashboard, module landing pages and admin overview |
| G5 | **No page-header pattern** | Doc 2 section 7: icon tile, one H1, short description, at most one primary action on the right | Each page builds its own heading | One `PageHeader` component, adopted on every page |
| G6 | **Dashboard is 1.x** | SCR-004: loop tracker (Learn, Practice, Prove, Verify, Connect, Get hired, Grow), next step card, completeness, getting-started list, recruiter readiness, continue learning | `features/dashboard` has one file, a stat card; page shows site totals | Rebuild to the prototype; the data it needs partly exists (profile, skills, quizzes, resume), the rest arrives with M4 to M6 and the dashboard shows honest "not started" states |
| G7 | **Landing page is 1.x** | SCR-001 / prototype home: "Learn it. Prove it. Get hired.", seven mono chips, four module cards, gradient hero (deep teal to forest to eucalyptus, text kept off the pale end), network-line illustration, lime primary on dark | `Hero.tsx`: "Connect, Learn & Grow Together", blurred glow blobs, old 3D cube art, "Join over 2000+ network professionals" (an unverified number, and Doc 2 forbids pressure and unproven claims) | Rebuild home to the prototype; keep the tagline as brand line; drop the unverified count; use `hero-illo.svg` or the network-line style from Doc 2 section 9 |
| G8 | **Header lacks items** | Doc 2 section 7: sticky header with workspace label, search (Ctrl/Cmd K), **language**, theme, notifications, account | Search, theme, notifications, account; no workspace label, no language switch | Add the workspace label per role; add language switch and Hindi strings for the key screens (TASK-051); Noto Sans Devanagari, line height at least 1.6 |
| G9 | **Layout widths** | Content up to 1160 px (1320 at 1536 px), padding 16, 24, then 32 to 40 | Tailwind `container` with 2rem padding and 1400 px at 2xl | Set container max to 1160/1320 and padding per Doc 2 |
| G10 | **Radius tokens only partly used** | 6 tags, 10 buttons and inputs, 14 cards and dialogs, 20 feature panels | 54 uses of the Grove card radius against 103 `rounded-md`, 30 `rounded-lg`, 13 `rounded-xl` | Replace generic radius classes with the token classes; add a lint rule |
| G11 | **Logo and brand mark** | Mark is a lime dot with a forest ring; logotype in Inter semibold until OPEN-02 | White-on-transparent image logo placed on a deep-teal tile to survive the light theme | Owner decision on OPEN-02; until then the Doc 2 text mark |
| G12 | **Illustrations unused** | Doc 2 section 9: subtle network lines and nodes in low-opacity eucalyptus; one small empty-state line illustration | Empty states are text only; no illustration set | Add a small illustration set from `Designs/illustrations` and a network-line background for heroes |
| G13 | **Charts and data cards** | Inspiration images: donut and stacked bar with direct labels; Doc 2 section 10: title, unit, text summary, data table alternative | Admin activity chart has been re-tokened; no data-table alternative or text summary | Add chart wrapper with summary and table toggle |
| G14 | **Tables on small screens** | Below 768 px tables become stacked cards | Some admin tables scroll sideways | Add a responsive `DataTable` that stacks |
| G15 | **Unsaved changes, multi-step flows** | DES-012; Doc 2 section 10 step indicator, save and resume | Onboarding is resumable but there is no shared step indicator or leave-warning | Add `Stepper` and a leave-guard hook |
| G16 | **Product vocabulary** | Doc 2 section 11.2: Member not User, Jobs/Positions, Forwarded, Verified skill, Evidence | Some screens still say "user" and 1.x wording | Vocabulary pass with a test list of banned words |
| G17 | **Missing screens** | 46 screens; 32 in the prototype | About 12 exist | M4 (Learn, Practice, Assessments), M5 (evidence, badges), M6 (Jobs, Applications, Recruiter) and admin screens; build each from the prototype |

## 5. Why it happened

1. I read Document 2 as the whole design brief and treated the HTML and images as extras. The prototype was the stronger source, because Document 2 itself says its components were "built in the reference prototype" and its token file "came with" it.
2. The re-skin was done by swapping colour classes on existing screens, not by rebuilding the screens from the prototype. That gets the palette right and the experience wrong.
3. I reported progress against the token system and the accessibility scan, which were real, instead of against the prototype's screens, which would have shown the gap at once.
4. Visual checks were done on public pages and a QA pass of signed-in screens for breakage, not for fidelity to a reference.

## 6. Recovery plan (nothing here is started)

Order matters: foundations first, so every later screen is built once.

| Step | Work | Needs from owner |
| --- | --- | --- |
| 0 | Settle the source of truth (section 3) and OPEN-01, OPEN-02 | **Answers** |
| 1 | Capture a screenshot of every prototype screen (light, dark, mobile) as the acceptance pictures; store them under `docs/design/reference/` | Permission to store copies of the prototype assets in the repo |
| 2 | Foundations: load Inter, JetBrains Mono and Noto Sans Devanagari; container widths; radius sweep; module scoping (`data-module`); `PageHeader`, `HeroCard`, `StatCard`, `Stepper`, `DataTable`, chart wrapper, illustration set | none |
| 3 | Shell: workspace label, language switch, header order, sidebar marker, brand mark | OPEN-02 |
| 4 | Landing, Fees and Join pages from the prototype (SCR-001 to SCR-003) | Fee text (SCR-002 needs Document 1 numbers) |
| 5 | Member dashboard from the prototype (SCR-004) with honest empty states | none |
| 6 | Existing modules in the prototype's pattern: community (SCR-010, 011), profile (SCR-012), notifications (SCR-013), quizzes and certificates as assessments | none |
| 7 | New screens built from the prototype as their milestones start (M4 to M6) | decisions listed in Doc 14 |
| 8 | A fidelity check per screen against its acceptance picture, with the owner reviewing a side-by-side sheet | owner time |

Estimated size: steps 1 to 3 about 2 sessions; steps 4 to 6 about 4 to 5 sessions; the rest follows the milestones.

## 7. Not verified

Pixel-level comparison of every built screen against the prototype (only the home, dashboard, community, jobs and assessments views of the prototype were rendered this day; the other prototype screens were not opened); how the prototype's Hindi strings look; the prototype's behaviour with real data (it is a demo with fixed data); whether the owner wants the prototype's dark-first home (it follows the browser's colour scheme).
