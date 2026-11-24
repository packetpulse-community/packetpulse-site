# Personal data breach response (SEC-09, OPS-03)

Requirements: **SEC-09** "Consent, export, erasure and retention follow DPDP and Document 1 section 10.7; breach response is written and rehearsed" and **OPS-03** "A written incident process: who decides, who is told, how members are informed". PRD-045 asks for "breach reporting within the required time". This page is the personal-data-breach part of [incident-process.md](incident-process.md); read that page for severity levels and the general steps. If the two disagree, the stricter one applies until the owner reconciles them.

**Status: draft written 24 Nov 2026 for the owner to adopt. It has not been rehearsed yet** (the log is at the end). **Every legal period, deadline, threshold and wording below is "counsel to confirm". Nothing here is legal advice.** Where a time limit is needed the page says *counsel to confirm the exact period*; do not fill in a number from memory or from a news article, and do not treat the absence of a number as permission to wait.

## 1. What counts as a personal data breach

Any event where personal data held by PacketPulse or by one of its providers (section 8) was, or may have been, **accessed, copied, changed, lost, deleted or made public by someone who should not have been able to**, or became unavailable when it should not have. If you are unsure, treat it as a breach and start section 3; stopping later costs less than starting late.

Examples for this system: a leaked or committed secret (database URL, `SUPABASE_SECRET_KEY`, JWT secrets, Resend key); a backup file readable by the wrong person; an export zip sent to the wrong member; a member seeing another member's profile, resume or compensation fields (permission bug); an admin account used by someone else; a stolen laptop with a signed-in admin session; a provider telling us they were breached; a public URL to a private file; a mistaken email to many members with addresses visible; an erased account's data found in a place the erasure does not cover.

The personal data held is mapped in [the data map](../research/10-threat-model-and-data-map.md) (section 3) and the erasure and retention tables in [data-retention.md](data-retention.md). The most sensitive items are: date of birth, current CTC and notice period, resumes and evidence files, WhatsApp numbers, email addresses, IP addresses in session and error logs, the content of data exports, and any quiz extra-time reason (it can describe a health need).

## 2. Who decides, who is told

Owner names are from the owner's working agreement of 22 Nov 2026. **Product lead and operations lead were not named: Jignesh Ameta until told otherwise (assumption).** Phone numbers and email addresses live in the contact sheet in [incident-process.md](incident-process.md), which the owner still has to fill in.

| Role | Who | Decides / does |
| --- | --- | --- |
| Breach lead (decides) | **Jignesh Ameta**, Product Engineer, tech lead (also product lead and operations lead by assumption) | Calls it a breach, sets severity, orders containment, decides when members are told, signs off every outside message, keeps the log. |
| Second contact | **Karthik Binzade**, Analyst, design lead | Takes over when the lead cannot be reached within 1 hour; writes and reviews member messages in plain words; keeps the timeline; leads the post-incident review notes. |
| Legal counsel | Not yet named: `[OWNER: counsel name and contact]` | Confirms whether the law requires a notice, to whom, by when, and the wording. Decides the regulator notice; the owner signs it off. |
| Providers | Section 8 | Asked for their own incident facts and logs. |

**Who may do what alone**

- Contain (rotate a secret, switch on maintenance mode, disable an account, revoke a key): the lead, or either contact in an emergency, and they tell the other straight away.
- Tell members: the lead decides, counsel reviews anything that involves personal data, the second contact sends.
- Tell the regulator (Data Protection Board of India, or whatever authority counsel names): **counsel prepares, the owner signs off, nobody else contacts a regulator.**
- Tell a provider: the lead.
- Public statement (banner, social, status page): the lead, after counsel has seen it.

**Who is told, and when**

| Who | When | How | By whom |
| --- | --- | --- | --- |
| Second contact | Immediately when the lead starts the log | Phone call, then the shared incident note | Lead |
| Legal counsel | **Within the first hour of any possible breach** (SEV1), before any outside message | Phone, then email with the facts in section 5 step 2 | Lead |
| The provider(s) involved | As soon as containment starts | Their support or security channel | Lead |
| Data Protection Board of India | **Counsel to confirm the exact period** (the clock is treated as running from the moment the lead became aware of a possible breach, so do not wait to be sure) and whether a first short notice and a later detailed report are both needed | The route and form counsel names | Counsel drafts, owner signs off, lead sends |
| Each affected member | **Counsel to confirm the exact period**; plain notice as soon as the facts are known, without waiting for the full cause | Email from a named sender, plus a banner on the site; a second channel if email addresses are the affected data | Second contact sends, lead approves |
| All members | Only if the incident is wide enough that every member should act, decided by lead and counsel | Banner and email | Same |
| Police / CERT-In | **Counsel to confirm** whether any other reporting duty applies to this incident (for example a cyber-security incident rule separate from DPDP) | As counsel says | Counsel |
| Insurers, payment provider, partners | **Counsel to confirm** whether a contract or policy requires notice | As the contract says | Lead |

## 3. Decision tree

Start at the top the moment anyone says "this might be a breach". Write down the time at each step.

```
1. Is personal data possibly involved (read, copied, changed, lost, or exposed)?
   ├─ No, and you can say why from evidence  → this is a normal incident: follow incident-process.md (SEV2/SEV3). Note the reason in the log.
   └─ Yes, or unsure                         → go to 2. Treat as SEV1.

2. Contain first (do not wait to understand the cause)
   Rotate/revoke the secret, switch on maintenance mode, disable the account or feature, block the URL.
   Is it still happening?
   ├─ Yes → keep containing; tell the second contact and counsel now; go to 3 in parallel.
   └─ No  → go to 3.

3. Preserve evidence (section 6) before logs roll off or anything is "cleaned up".

4. What is the scope? Which people, which fields, which period?
   ├─ Known and small     → list the members affected (query by id; never paste personal data into chat).
   ├─ Known and large     → affected = everyone with that field; plan for all-member notice.
   └─ Not known yet       → say so; assume the wider case for the first notice; narrow later.

5. Was the data readable by the person who got it?
   ├─ Encrypted or hashed and the key not exposed (for example bcrypt hashes only) → lower risk, still log it, counsel decides on notice.
   └─ Readable (plain text, a file, a profile page, an export)                      → higher risk, go to 6.

6. Could this harm a member (identity misuse, discrimination, loss of job, embarrassment, being contacted by strangers)?
   ├─ Likely or unsure → notify the affected members and the regulator as counsel advises (section 2, "counsel to confirm the exact period").
   └─ Unlikely         → counsel records why no notice is needed; keep that record at least as long as the audit log (at least 3 years, Document 1 section 10.7).

7. Notify (section 4), fix the cause, recover, then review (section 9).
```

When the answer to any question is "I do not know", take the cautious branch and tell counsel.

## 4. What members and the regulator are told

**Members** (plain words, no blame, no jargon; Document 2 section 11 "what happened, why, how to fix it"):

1. What happened, and when it was found.
2. Which of their data was involved, and which was not.
3. What this could mean for them, said honestly.
4. What PacketPulse has done and is doing.
5. What they should do (change a password and anywhere it was reused; ignore messages that ask for a code or money; check their profile).
6. Who to contact, and when the next update comes. The contact is the grievance contact on the Your data page (`GRIEVANCE_CONTACT_EMAIL`).
7. A sentence that they can ask for a copy of their data or delete their account at any time on Your data.

**The regulator** (content and form: **counsel to confirm**). The facts to have ready, whatever the form: what happened and how it was discovered; the date and time it began, when PacketPulse became aware, and when it was contained; the kinds and approximate number of people and records affected; the kinds of data; the likely consequences; what has been done to contain and reduce harm; what is being done to stop a repeat; the contact person; and the member notice that was sent. Provide anything counsel says a later, fuller report must contain. **Counsel to confirm the exact period for each.**

Keep a copy of every message sent, with the time, the sender and the recipient list (a count is enough in the log; the list itself stays in the evidence folder).

## 5. Steps (checklist for the lead)

1. **Start the log** (section 10, "Incident log"). Time, who found it, what was seen. Tell the second contact.
2. **Brief counsel** within the first hour, using only facts: what, when, which data, how many people, what is contained. Ask for the notification periods and the form of notice, and write the answer in the log.
3. **Contain** (incident-process.md step 3). For a leaked secret: rotate the secret in the provider console and the hosting environment; if it is a JWT secret, all sessions end (see [environments.md](environments.md)). For a permission bug: switch on maintenance mode or the relevant feature switch while it is fixed.
4. **Preserve evidence** (section 6).
5. **Scope** the affected people (decision tree step 4). Record how the list was built.
6. **Decide** with counsel: member notice, regulator notice, other duties. Record who decided and when.
7. **Notify** using section 7, only after counsel has seen the text.
8. **Fix and verify**: fix the cause, add a test that would have caught it, check `/api/health` and a manual sign-in, restore from backup only if data was lost ([backups.md](backups.md)).
9. **Review** within 5 working days (section 9).

## 6. Evidence to preserve

Do this before cleaning up. Copy it somewhere only the lead and second contact can read (not the repository, not chat). Note who copied what and when. Hash the files if possible.

| Evidence | Where it lives | Note |
| --- | --- | --- |
| Backend request and error logs | Render logs (they roll off quickly on the free plan; copy them out at once) | Look for the first sign, not only the last |
| Web logs | Vercel logs | Same |
| Database audit log | `admin_activity_logs` (append-only; a trigger refuses UPDATE and DELETE) | Export the rows around the incident: actor, action, target, time |
| Private file access log | `file_access_logs` (append-only) | Shows who opened which private file |
| Data requests | `data_requests` and their audit rows | Shows exports and erasures around the time |
| Session records | `refresh_tokens` (time, user agent, IP; token hashes are never copied out) | Shows sign-ins from unknown places |
| Consent history | `consent_records` (append-only) | Proves what members agreed to |
| Provider logs | Supabase dashboard logs and auth logs, the email provider's sending log (Resend or SMTP), Redis provider logs | Ask the provider to keep their copy; note the request time |
| The changed code and settings | `git log` and the diff for the period; deployment history; environment-variable change history at Render and Vercel | Do not rewrite history |
| The affected database state | A read-only snapshot or a backup taken after containment ([backups.md](backups.md)) | Do not alter production rows to "fix" evidence |
| Screenshots and messages | Screenshots of what the reporter saw; the original report; any message from a third party | Keep originals |
| Our own actions | The incident log | Every action with a time |

Do **not** delete accounts, clear logs, force-push, or run cleanups until evidence is copied. Never run anything against production from a laptop with `apps/backend/.env`'s values without the lead's say-so (the file holds live settings).

## 7. Message templates

Fill in the square brackets. Counsel reviews each before it goes out. Send from a named person, not a no-reply address.

### 7.1 Member notice: personal data breach

> **Subject:** Important: a security problem that affected your PacketPulse data
>
> Hello [first name],
>
> On [date] we found that [what happened, in one or two plain sentences]. We believe it began on [date] and we stopped it on [date].
>
> **Your data involved:** [for example: your name, email address and date of birth]. **Not involved:** [for example: your password, which we never store in plain text, and your resume].
>
> **What this could mean for you:** [honest, specific: for example someone could send you messages that look like they come from us].
>
> **What we have done:** [contained, fixed, told the regulator if counsel confirmed it, added a check].
>
> **What we suggest you do:** [change your PacketPulse password and any password you reused; do not share codes or send money to anyone who contacts you about this; tell us if you notice anything odd].
>
> You can see or download your data, or delete your account, at any time on the Your data page: [link]. For questions about this notice, write to [grievance contact name and email]. You will get a reply within 5 working days. We will send another update by [date].
>
> We are sorry that this happened. [Name, role], PacketPulse

### 7.2 Member notice: unsure scope, first message

> **Subject:** We are looking into a possible problem with your PacketPulse data
>
> Hello [first name],
>
> On [date] we found [what was seen]. We do not yet know whether your data was involved. We have [contained it]. We will tell you by [date] what we found, even if the answer is that nothing of yours was affected.
>
> In the meantime: [change your password; be careful with unexpected messages]. Questions: [contact].
>
> [Name, role], PacketPulse

### 7.3 Notice to the regulator (to be adapted by counsel)

> **To:** [authority and address counsel names]
> **From:** [Name], PacketPulse, [contact]
> **Date and time sent:** [IST]
>
> 1. **What happened:** [facts]
> 2. **When it began, when we became aware, when it was contained:** [times, IST]
> 3. **People and records affected:** [kinds, approximate numbers; "still being established" if so]
> 4. **Kinds of personal data:** [list]
> 5. **Likely consequences for them:** [list]
> 6. **What we have done to contain and reduce harm:** [list]
> 7. **What we are doing to prevent a repeat:** [list]
> 8. **Notice to affected people:** [sent on date / planned for date; copy attached]
> 9. **Contact person:** [Name, role, phone, email]
>
> A fuller report will follow by [date counsel confirms]. **Counsel to confirm the form, the content and every period.**

### 7.4 Message to a provider

> **Subject:** Security incident: request for logs and confirmation, [account/project id]
>
> We are investigating a possible personal data incident on [date]. Please keep all logs for [service] from [date] to [date], tell us whether you saw access from [IP / key id / account], and confirm any incident on your side. Contact: [Name, phone, email]. Reference: [incident id].

### 7.5 Public banner (only if the lead and counsel agree)

> We are looking into a security problem. If you are affected we are writing to you by email. Your data page is [link].

## 8. Providers (processing agreements, PRD-045)

PRD-045 requires "processing agreements with every provider". From the data map (section 4), as read from the repository; **none of the agreements is verified yet, and where each provider stores data is for counsel to confirm.** Each row needs the security contact filled in before the first rehearsal.

| Provider | Holds | Security or incident contact | Agreement on file? |
| --- | --- | --- | --- |
| Supabase | Database, Auth credentials, Storage, Realtime | `[OWNER: console and support route]` | Not verified: counsel to confirm |
| Render | Backend service and its logs | `[OWNER]` | Not verified: counsel to confirm |
| Vercel | Web app and its logs | `[OWNER]` | Not verified: counsel to confirm |
| Redis provider | Queues and presence | `[OWNER: which provider is live]` | Not verified: counsel to confirm |
| Email provider (Resend or SMTP host) | Recipient addresses and message text | `[OWNER]` | Not verified: counsel to confirm |
| GitHub | Source code, backup artifacts (if the backup workflow is switched on) | `[OWNER]` | Not verified: counsel to confirm |

## 9. After the incident

Within 5 working days (same as incident-process.md): a short review with the timeline, the root cause, the people and data affected, what worked and what did not, and actions with owners. Update the threat model and data map, add a test for the cause, and update this page if a step did not work. File the review next to the evidence. Keep the record of the decision (notified or not, and why) for at least 3 years.

## 10. Logs

### Incident log (copy one per incident)

| Time (IST) | Who | What was seen or done | Source or link |
| --- | --- | --- | --- |
| | | | |

### Notice register

| Date and time sent (IST) | To (group, count) | Channel | Sent by | Approved by | Counsel reviewed? | Copy kept at |
| --- | --- | --- | --- | --- | --- | --- |
| | | | | | | |

## 11. Table-top rehearsal

SEC-09 says the response is "written and rehearsed". Run this once before launch and again after any change to providers or the contact sheet, then fill in the log. No real data and no real message is sent. 60 to 90 minutes. Needed in the room (or on a call): Jignesh Ameta, Karthik Binzade, and counsel if available (otherwise someone plays counsel and the answers are marked "to check with counsel").

**Setup.** The facilitator is the person who is *not* the breach lead for that run. The facilitator reads each inject aloud; the team answers from this page, not from memory. A timer runs; the facilitator writes the times.

**Scenario A: a secret in a public place.** At 18:40 on a Friday a member emails: "I found a file on GitHub that has your database address and password in it." The commit is 3 hours old.

| Inject | Facilitator reads | The team must | Check against this page |
| --- | --- | --- | --- |
| 1 (T+0) | The email arrives in the support inbox. | Say who reads it, who is called and in what order. Start the log. | Section 2, section 5 step 1 |
| 2 (T+10 min) | The lead is on a train with no signal for the next 90 minutes. | The second contact takes over. Find the numbers. | Section 2; contact sheet filled in? |
| 3 (T+15 min) | The file is the backend `.env`. It has the Supabase secret key, the JWT secrets and the Resend key. | Contain: list every secret to rotate, in order, and where each is rotated. Say what rotating the JWT secret does to members. | Section 5 step 3; [environments.md](environments.md) |
| 4 (T+30 min) | Render's logs show a sign-in from an unknown IP to the Supabase project 2 hours ago. | Preserve evidence: what to copy, before what rolls off, where it is stored. | Section 6 |
| 5 (T+40 min) | Counsel is on the phone and asks: what data, how many people, readable or not? | Answer from the data map. Say which questions cannot be answered yet. Run the decision tree and state each branch taken. | Section 3, data map |
| 6 (T+50 min) | Counsel says a notice to members is needed. | Draft the member notice from 7.1 and mark every blank. State what is known and unknown. | Section 4, 7.1 |
| 7 (T+60 min) | A member replies to your draft notice: "Why did you store my CTC at all?" | Say where the answer lives (grievance contact, Your data page) and who replies. | Section 4 item 6 |
| 8 (T+70 min) | The regulator notice is due. | Say who prepares it, who signs, who sends, and which period applies. **Write down: counsel to confirm the exact period.** If counsel has already confirmed it, record the answer on this page. | Section 2 table |
| 9 (T+80 min) | Close. | State what is fixed, what test is added, who writes the review and by when. | Section 9 |

**Scenario B (second run): a permission bug.** A member reports that opening a colleague's public profile showed their current CTC. Walk the same injects: is it a breach (decision tree step 1), how many members could have seen the field (query the audit and access logs), what the first containment is (feature switch or maintenance mode), and how the notice differs from Scenario A.

**What to score.** For each inject: was the right person named in under 2 minutes; was the right page section found without searching; was any step missing or wrong; was any contact missing. Write every gap as an action with an owner in the log below, and fix this page.

### Rehearsal log

| Date | Scenario | Facilitator | Participants | Time to contain (decision) | Gaps found | Actions and owners | Page updated? |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `[not yet held]` | A | | Jignesh Ameta, Karthik Binzade | | | | |
| `[not yet held]` | B | | | | | | |

## 12. What this page still needs from the owner

1. Counsel named, with the confirmed periods for the member notice, the regulator notice and any other reporting duty. Until then every period reads "counsel to confirm".
2. The contact sheet in [incident-process.md](incident-process.md) filled in (phone and email for Jignesh Ameta and Karthik Binzade).
3. The provider rows in section 8 filled in, and the processing agreements confirmed.
4. `GRIEVANCE_CONTACT_EMAIL` and `GRIEVANCE_CONTACT_NAME` set in the backend environment, so the member notices point at a real mailbox.
5. The first rehearsal held and the log filled in.
