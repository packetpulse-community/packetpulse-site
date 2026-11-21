# 15. Alignment review against the four final 2.0 documents

Part of the [research pack](00-index.md). Written 21 Nov 2026. **Revised the same day** after the owner ruled which files are final.

**Source of truth (owner ruling, 21 Nov 2026):** the four documents in `PcktP_17-Oct-docs` are the final requirements: 1 Product Guide, 2 Design System and UX Guide, 3 Users, Screens and Page Flows, 4 Delivery Plan and Developer Handoff. Everything else the owner supplied (the reference prototype `PacketPulse 2.0.html`, `packetpulse-tokens.css`, the card-system and moodboard pages, the colour-system page, the inspiration images, the illustrations, the 16 Oct documents A to F, and every document in this research pack) is analysis or reference material. Where they disagree with the four documents, the four documents win.

The first version of this review treated some reference files as requirements (the card system, the moodboard colours). That was wrong: Document 1 already says the moodboard and card system are replaced by Signal Grove (DEC-003, CON-02, CON-03, CON-04). Those parts are removed below.

## 1. What the final documents require, in one page

- **Product:** one loop, Learn, Practice, Prove, Verify, Connect, Get hired, Grow (DEC-001). Every feature serves it. Evidence over claims; people decide, systems assist; trust by design; accessible and calm.
- **Look (DEC-003 to DEC-008):** Signal Grove. Light first, dark designed and tested separately. Inter for UI, JetBrains Mono for technical text and numbers, Noto Sans Devanagari for Hindi. Module accents: Community forest, Learning indigo, Recruitment blue, Payments plum. Status always has text and a glyph. Breakpoints 640, 768, 1024, 1280, 1536.
- **Rules (DES-001 to DES-012):** every flow has entry, recovery, empty and error states; one primary action per view; show where you are, what changed, what to do next; ask only what is needed and say why; work is recoverable.
- **Layout (Doc 2 section 7):** page container up to 1160 px (1320 at 1536), 232 px sidebar from 1024, sticky header with workspace label, search, language, theme, notifications, account; page header = icon tile + one H1 + short description + at most one primary action; breadcrumbs deeper than two levels; tables become stacked cards below 768 px.
- **Screens (Doc 3):** 46 screens. The member's home is a dashboard with a loop tracker, next step, completeness and a getting-started list (SCR-004). The public home explains the product loop and links to fees (SCR-001).
- **Rules with numbers (Doc 1 section 6 and 10, Doc 4):** onboarding fields (PRD-003), resume types (PRD-007), assessment, notification, moderation, retention and authentication defaults. Most numbers in section 10 are marked **[REVIEW]**: recommended, not confirmed, until the owner approves.
- **How done is judged (Doc 4):** a task is Done only with its acceptance criteria met with evidence, its tests passing, and (for design) components that match Document 2 with every state visible.

## 2. Verdict

The design **tokens** follow Document 2 exactly. The **experience** does not yet follow Documents 2 and 3, for one reason: I applied the colours to the existing 1.x screens instead of rebuilding the screens to the screen register and page rules. I also let a few task briefs drift from the Document 1 and 4 rules (section 5).

Scores are my judgement, not measurements.

| Area (final-document source) | Alignment | Reason |
| --- | --- | --- |
| Colour tokens, light and dark, contrast (Doc 2 s4) | High, about 90% | Hex-exact; 77 contrast assertions pass |
| Accessibility baseline (Doc 2 s13) | High, about 80% | axe scan 0 violations on scanned pages; no real screen-reader pass (TASK-050) |
| States and patterns (DES-001, Doc 2 s10, s12) | Medium, about 60% | Loading, empty, error and field errors widely adopted; no leave-warning, no step indicator pattern |
| Navigation and shell (Doc 2 s7, Doc 3 s2.2) | Medium, about 60% | Role-based navigation, 232 px sidebar, mobile bar, breadcrumbs, command palette; no workspace label, no language switch |
| Cards (Doc 2 s8) | Low to medium, about 40% | Generic card; the profile, post, job, metric, assessment and badge anatomies are not defined as components |
| Typography (DEC-004, Doc 2 s5) | Low, about 30% | Inter and JetBrains Mono are named in tokens but never loaded; the app renders in the system font |
| Module identities (DEC-005, Doc 2 s4.2) | Very low, about 10% | Tokens exist; no screen sets a module, so every page is forest |
| Public home (SCR-001) | Low, about 25% | Still the 1.x hero and copy; does not explain the loop or link to fees |
| Member dashboard (SCR-004) | Very low, about 15% | Still the 1.x site-totals tiles; no loop tracker, next step, completeness or getting-started list |
| Screens that exist (Doc 3, 46) | Low, about 12 of 46 | The rest belong to M4 to M6 or are planned |

## 3. UI/UX gaps against Documents 2 and 3

| # | Gap | Requirement | Built today | Fix |
| --- | --- | --- | --- | --- |
| G1 | Fonts not loaded | DEC-004; Doc 2 s5 | `--font-inter` is a system stack in `shared/styles/globals.css` | Load Inter, JetBrains Mono, Noto Sans Devanagari with `next/font`, subsetted |
| G2 | Module accents unused | DEC-005; Doc 2 s4.2: module colours identify function; shell and primary buttons stay the same | `data-module` is set nowhere | Scope Community, Learning (and later Recruitment, Payments) per section; use for progress, icons, active marker |
| G3 | No page-header pattern | Doc 2 s7: icon tile, one H1, description, at most one primary action | Each page builds its own heading | One `PageHeader`, adopted everywhere |
| G4 | Card anatomies missing | Doc 2 s8: profile, member, post, job, candidate, assessment/learning, badge, notification, metric, form section, dialog, empty/error panels, with content order and rules | One generic card | Build the card components with their content order; informational cards not clickable |
| G5 | Dashboard is 1.x | SCR-004: loop tracker, next step, completeness, getting-started list; WF-001 first action | `features/dashboard` is one stat-card file; page shows site totals | Rebuild to SCR-004; show honest not-started states where M4 to M6 data does not exist yet |
| G6 | Home is 1.x | SCR-001: explain the loop; Join, Sign in, how fees work. Doc 2 voice: no urgency, no scarcity | `Hero.tsx`: old headline, glow blobs, old art, "Join over 2000+ network professionals" (unverified number) | Rebuild to SCR-001; remove the unverified count; add Fees (SCR-002) when the fee text exists |
| G7 | Header incomplete | Doc 2 s7: workspace label, search, language, theme, notifications, account | Search, theme, notifications, account | Add workspace label per role and the English/Hindi switch (DEC-028, PRD-048, TASK-051) |
| G8 | Container widths | Doc 2 s7: 1160 px (1320 at 1536), padding 16/24/32-40 | Tailwind container, 2rem padding, 1400 px at 2xl | Set to the Doc 2 values |
| G9 | Radius scale partly used | Doc 2 s6: 6 tags, 10 controls, 14 cards and dialogs, 20 panels | 54 uses of Grove card radius against 103 `rounded-md` and 43 other generic classes | Replace generic radius with the token classes; add a check |
| G10 | Tables on phones | Doc 2 s7 and Doc 3 s3: below 768 px a table becomes stacked cards | Some admin tables scroll sideways | Responsive `DataTable` |
| G11 | Charts | Doc 2 s10: title, unit, text summary, legend or direct labels, data table alternative | Re-tokened, no summary or table | Chart wrapper |
| G12 | Unsaved work, multi-step | DES-012; Doc 2 s10: step indicator, save and continue later, review before submit | Onboarding resumable; no shared step indicator; no leave-warning | `Stepper` and a leave-guard |
| G13 | Illustration | Doc 2 s9: subtle network lines and nodes in low-opacity eucalyptus or mint; one small line illustration per empty state | None | Small illustration set; hero network lines |
| G14 | Brand mark | OPEN-02 (recommended, not confirmed): the name in Inter semibold now; mark = lime dot with forest ring | Old image logo on a dark tile | Owner to approve OPEN-02, then apply |
| G15 | Vocabulary | Doc 2 s11.2: Member, Jobs/Positions, Forwarded, Verified skill, Evidence | Some 1.x wording ("user") remains | Pass with a banned-words test |
| G16 | Copy patterns | Doc 2 s11.1: verb buttons, error = what/why/fix, empty = what/why/how to start, confirmations name the effect | Mixed | Copy pass per feature |
| G17 | Formats | Doc 2 s11.3: dates "17 Oct 2026, 3:30 pm IST", rupee Indian grouping, tabular numbers | Not checked | Shared formatters and tests |
| G18 | Missing screens | Doc 3 s4 | About 12 of 46 | Built with their milestones, to the page rules |

## 4. Why it happened

1. I took Document 2 as the whole design brief and did not carry Document 3's screen register into the visual work. The re-skin swapped colour classes on existing screens.
2. I reported progress against the token system and the accessibility scan, which were real, rather than against SCR-001 and SCR-004, which would have shown the gap.
3. Visual checks were for breakage, not fidelity to the screen register.

## 5. Requirement mismatches found while reading Documents 1 and 4

These are not visual. They are places where what I built or briefed differs from the final documents.

| # | Final document says | Built | Severity | Fix |
| --- | --- | --- | --- | --- |
| R1 | **PRD-003 / DEC-018:** required for everyone: name, date of birth, years of experience, domain or industry, current or target role, at least one skill, LinkedIn, verified email, WhatsApp. Experienced also give current company, current CTC, notice period. Applying is blocked until complete and the screen lists what is missing | `ONBOARDING_ITEMS` = experience level, date of birth, target role, goals, skills. Not required or not collected: domain or industry, LinkedIn (PRD-005), current company, CTC, notice period. WhatsApp treated as optional. "Goals" is an item the documents do not list | High (it defines "profile ready") | Align the required list to PRD-003 with Fresher/Experienced branching (PRD-002) and the PRD-005 LinkedIn check; WhatsApp format per PRD-006; remove or keep "goals" as optional only |
| R2 | **PRD-007, API-007:** resume PDF, DOC and DOCX up to 5 MB | PDF and DOCX only. A code comment says "Owner decision (task brief): legacy DOC is not accepted". **That attribution is wrong: the owner never decided it; my task brief asked for PDF and DOCX "per the PRD", which misread the PRD** | Medium | Accept DOC (the file scanner already knows the DOC signature), with the same isolated extraction, or ask the owner; fix the comment either way |
| R3 | **SCR-038 sample copy:** "The link works for 7 days" | Export link lifetime chosen by the data-rights session (my brief suggested 24 hours) | Low | Change to 7 days, or ask the owner; note the 24-hour figure was my suggestion, not the documents' |
| R4 | **OPEN-05 / 10.2 (recommended):** 3 attempts in any 90 days; retake gap 7 days; pass mark 70% (60 to 80%); randomised pool; validity 24 months; honesty statement; extra time on request | `maxAttempts` default 3 (no 90-day window), `retakeGapSeconds` default 0, no validity, no honesty statement tick in the attempt flow | Medium (values are [REVIEW], not confirmed) | Apply the 10.2 defaults and add validity and the honesty tick, once the owner approves OPEN-05 |
| R5 | **OPEN-13 / 10.9 (recommended):** passwords at least 12 characters, breach check, no complexity rules, no forced rotation; MFA for staff and recruiters; lockout 5 wrong codes then 15 minutes | Password rules still have uppercase and special-character complexity (1.x); MFA not built (TASK-044) | Medium | Owner approves OPEN-13 (TASK-006), then change the rules |
| R6 | **10.7 retention (recommended, counsel):** inactive notice at 2 years and erasure at 3; consent records life plus 3 years; audit at least 3 years; notification logs 12 months; evidence files 12 months | Defaults chosen by the data-rights session; not yet compared line by line with 10.7 | Low | Compare and align in `docs/ops/data-retention.md` |
| R7 | **PRD-048, DEC-028:** English default, Hindi switch | No switch | Low (Proposed, TASK-051 is P2) | With G7 |
| R8 | **PRD-054:** guidelines accepted before the first post | Built (TASK-026) | none | n/a |
| R9 | **PRD-001:** 6-digit code, 10 minutes, 5 attempts, limited resends | Built (TASK-022) | none | n/a |
| R10 | **PRD-041, 10.3:** quiet hours 21:00 to 08:00 IST, cap 3 a day, critical exempt | Built (TASK-021) | none | n/a |
| R11 | **SEC-05:** members 30 days idle; staff 30 minutes idle and 8 hours absolute | Built (TASK-009) | none | n/a |

Two things I cannot tell from the code and the owner should answer: whether Fresher/Experienced selection exists at all (PRD-002; I found no trace of it), and whether `professionalExperience` is meant to carry it.

## 6. Recovery plan (nothing started)

Order matters: fix the foundations and the requirement mismatches first so later screens are built once.

| Step | Work | Needs from owner |
| --- | --- | --- |
| 0 | Confirm this review. Answer: R2 (accept DOC?), R3 (7 days?), the Fresher/Experienced question | answers |
| 1 | **Requirement fixes R1, R2, R3** (onboarding to PRD-003 and PRD-002, DOC resumes, export link) with tests (TEST-001, TEST-003, TEST-004) | none |
| 2 | **UI foundations G1, G2, G3, G4, G8, G9, G10, G11, G12:** fonts, module scoping, `PageHeader`, card components, container and radius, `DataTable`, chart wrapper, `Stepper` and leave-guard | none |
| 3 | **Shell G7, G14:** workspace label, language switch, brand mark | OPEN-02 for the mark |
| 4 | **SCR-001 and SCR-004** (home and dashboard) to the screen register; SCR-002 Fees when the fee text exists | fee wording |
| 5 | **Existing modules to the page rules:** community (SCR-010, 011), profile (SCR-012), notifications (SCR-013), assessments (SCR-007, 034) | none |
| 6 | **Copy, vocabulary and formats G15 to G17** with tests | none |
| 7 | **R4 to R6** once OPEN-05, OPEN-13, OPEN-06 are approved | the approvals in Doc 14 |
| 8 | **M4 to M6 screens** built from the start to the page rules; a fidelity check per screen against its SCR entry (and the prototype as a reference picture) | decisions in Doc 14 |

Estimated size: steps 1 to 3 about 3 sessions; steps 4 to 6 about 3 to 4; step 7 about 1.

## 7. Not verified

Pixel-level fit of each built screen to its SCR entry; Doc 2 section 11.3 formats in the built screens; whether any 1.x vocabulary remains outside the screens I opened; assessment validity and honesty tick (searched for fields, did not exercise the flow); the exact export link lifetime in the code; the data-rights defaults against section 10.7 line by line.
