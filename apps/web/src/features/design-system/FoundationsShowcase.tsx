"use client";

import { BookOpen, Briefcase, MessageSquare, Wallet } from "lucide-react";
import { useState } from "react";
import { PageHeader } from "@/shared/components/PageHeader";
import {
  AssessmentCard,
  BadgeCard,
  CandidateCard,
  FormSection,
  JobCard,
  MemberCard,
  MetricCard,
  NotificationItem,
  PostCard,
  ProfileCard,
} from "@/shared/ui/cards";
import { ChartFrame, seriesAt } from "@/shared/ui/charts";
import { Button } from "@/shared/ui/primitives/Button";
import { DataTable, type DataTableColumn } from "@/shared/ui/primitives/DataTable";
import { Dialog } from "@/shared/ui/primitives/Dialog";
import { EmptyState } from "@/shared/ui/primitives/EmptyState";
import { ErrorState } from "@/shared/ui/primitives/ErrorState";
import { ReviewList, StepActions, Stepper } from "@/shared/ui/stepper";
import { MODULE_LABELS } from "@/shared/theme/module-scope";

// The UI foundations of Document 2 (G1 to G12) shown live: type scale, module scoping, page header,
// every card type, a responsive table, a chart with its table, and a multi-step flow. Sample data only.

const TYPE_SCALE = [
  { cls: "text-page", name: "Page heading", spec: "30 to 48 px fluid, weight 700", sample: "Your learning path" },
  { cls: "text-section font-semibold", name: "Section heading", spec: "24/32, weight 600", sample: "Recent activity" },
  { cls: "text-card-title", name: "Card heading", spec: "17/24, weight 600", sample: "Routing basics" },
  { cls: "text-body", name: "Body", spec: "16/24, weight 400", sample: "Short sentences in plain words." },
  { cls: "text-small", name: "Small", spec: "14/20", sample: "Supporting text and hints." },
  { cls: "font-mono text-metric tabular-nums", name: "Metric value", spec: "JetBrains Mono 30/36, weight 600", sample: "12,50,000" },
];

interface Member {
  id: string;
  name: string;
  role: string;
  city: string;
  joined: string;
}
const MEMBERS: Member[] = [
  { id: "1", name: "Asha Rao", role: "Member", city: "Pune", joined: "5 Jan 2026" },
  { id: "2", name: "Ravi Kumar", role: "Mentor", city: "Bengaluru", joined: "11 Feb 2026" },
  { id: "3", name: "Meera Nair", role: "Member", city: "Chennai", joined: "2 Mar 2026" },
  { id: "4", name: "Kabir Shah", role: "Member", city: "Mumbai", joined: "19 Mar 2026" },
];
const MEMBER_COLUMNS: DataTableColumn<Member>[] = [
  { field: "role", header: "Role" },
  { field: "name", header: "Name", primary: true },
  { field: "city", header: "City" },
  { field: "joined", header: "Joined", sortable: false },
];

const STEPS = [
  { id: "about", label: "About you" },
  { id: "work", label: "Your work" },
  { id: "review", label: "Review" },
];

const CHART = [
  { label: "Forums", value: 42 },
  { label: "Quizzes", value: 31 },
  { label: "Blogs", value: 17 },
  { label: "Recordings", value: 10 },
];

export function FoundationsShowcase() {
  const [step, setStep] = useState(0);
  const [dialog, setDialog] = useState(false);
  const total = CHART.reduce((s, d) => s + d.value, 0);

  return (
    <>
      <section aria-labelledby="type" className="space-y-4">
        <h2 id="type" className="text-2xl font-semibold">Type scale</h2>
        <p className="max-w-prose text-sm text-text-secondary">
          Inter for the interface, JetBrains Mono for counts, IDs and ledger values, Noto Sans Devanagari for Hindi
          (line height at least 1.6). Sentence case, tabular numerals, balanced heading wrap.
        </p>
        <ul className="divide-y divide-border rounded-grove-card border border-border bg-surface">
          {TYPE_SCALE.map((t) => (
            <li key={t.name} className="flex flex-col gap-1 p-4 sm:flex-row sm:items-baseline sm:justify-between">
              <span className={t.cls}>{t.sample}</span>
              <span className="text-small text-text-secondary">
                {t.name}: {t.spec}
              </span>
            </li>
          ))}
          <li lang="hi" className="p-4 text-body">हिंदी पाठ के लिए पंक्ति की ऊँचाई कम से कम 1.6 रखी जाती है।</li>
        </ul>
      </section>

      <section aria-labelledby="modules" className="space-y-4">
        <h2 id="modules" className="text-2xl font-semibold">Module accents and page header</h2>
        <p className="max-w-prose text-sm text-text-secondary">
          Module colors identify function; they do not replace the brand. The icon tile, progress and the active
          navigation marker take the module accent; the shell, neutrals and primary buttons stay the same.
        </p>
        <div className="grid gap-4 md:grid-cols-2">
          {(
            [
              ["community", MessageSquare, "Forums and blogs"],
              ["learning", BookOpen, "Quizzes, resources and tools"],
              ["recruitment", Briefcase, "Jobs and applications (later)"],
              ["payments", Wallet, "Fees and receipts (later)"],
            ] as const
          ).map(([id, Icon, note]) => (
            <div key={id} data-module={id} className="space-y-4 rounded-grove-card border border-border bg-surface p-4 sm:p-5">
              <PageHeader as="h3" icon={Icon} title={MODULE_LABELS[id]} description={note} action={<Button size="sm">Primary action</Button>} className="[&_h3]:text-section" />
              <div role="progressbar" aria-label={`${MODULE_LABELS[id]} progress sample`} aria-valuenow={60} aria-valuemin={0} aria-valuemax={100} className="h-2 overflow-hidden rounded-grove-pill bg-surface-subtle">
                <div className="module-progress h-full w-3/5" />
              </div>
              <p className="module-nav-active rounded-grove-control px-3 py-2 text-sm font-medium">Active navigation marker</p>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="card-types" className="space-y-4">
        <h2 id="card-types" className="text-2xl font-semibold">Card types</h2>
        <p className="max-w-prose text-sm text-text-secondary">
          Surface, 1 px border, 14 px radius, 20 px padding (16 on mobile), title first, supporting text, then
          actions. Informational cards have no hover state; interactive cards have a hover tint, a focus ring and one main
          link.
        </p>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          <MetricCard headingLevel="h3" label="Members" value={12500} context="Last 30 days" definition="Approved members with a verified email." />
          <MetricCard headingLevel="h3" label="Pending approvals" value={3} definition="Members waiting for an admin to approve them." href="#card-types" attention />
          <PostCard headingLevel="h3" title="Why does OSPF keep flapping on one link?" mode="Troubleshooting" author="Asha Rao" time="2 days ago" replies={4} useful={2} status={{ tone: "success", label: "Answered" }} href="#card-types" />
          <ProfileCard headingLevel="h3" name="Asha Rao" role="Network engineer" location="Pune" verifiedSkills={["OSPF", "BGP"]} completeness={72} actions={<Button size="sm" variant="outline">View profile</Button>} />
          <MemberCard headingLevel="h3" name="Ravi Kumar" reputation={1250} expertise={["Routing", "Automation"]} actions={<><Button size="sm" variant="outline">Follow</Button><Button size="sm" variant="outline">Request mentoring</Button></>} />
          <JobCard headingLevel="h3" title="Network engineer" company="Acme Networks" location="Pune" mode="Hybrid" experience="3 to 5 years" requiredSkills={["BGP", "Firewalls"]} preferredSkills={["Python"]} fee="Placement fee shown before you apply" experiencedOnly href="#card-types" />
          <CandidateCard headingLevel="h3" name="Meera Nair" role="Site reliability engineer" experience="4 years" decision={{ tone: "warning", label: "In review" }} stage="Interview" score={{ value: 82, label: "Assessment score" }} waiting="Waiting 3 days" actions={<><Button size="sm" variant="outline">Review</Button><Button size="sm" variant="outline">Compare</Button></>} />
          <AssessmentCard headingLevel="h3" title="Routing basics" level="Beginner" state={{ tone: "information", label: "In progress" }} progress={40} price="Free" action={<Button size="sm">Continue assessment</Button>} />
          <AssessmentCard headingLevel="h3" title="Advanced BGP" level="Advanced" state={{ tone: "neutral", label: "Locked" }} price="₹499" lockedReason="Pass Routing basics, then buy this assessment to start it." action={<Button size="sm" disabled>Buy assessment</Button>} />
          <BadgeCard label="assessment-verified" skill="OSPF" evidence={{ decidedBy: "PacketPulse assessment", date: "17 Oct 2026", expires: "17 Oct 2027" }} />
        </div>
        <ul className="grid gap-2 md:grid-cols-2">
          <NotificationItem title="Your answer was marked useful" message="On: Why does OSPF keep flapping?" time="3:30 pm" unread href="#card-types" />
          <NotificationItem title="Welcome to PacketPulse" time="Yesterday" unread={false} />
        </ul>
        <FormSection
          headingLevel="h3"
          title="Current compensation"
          why="Recruiters use this to match you to roles that fit."
          visibility="Only recruiters you are forwarded to can see this."
          actions={
            <>
              <Button variant="outline">Cancel</Button>
              <Button>Save changes</Button>
            </>
          }
        >
          <div className="flex flex-col gap-1">
            <label htmlFor="ds-ctc" className="text-sm font-medium">Current CTC (lakhs per annum)</label>
            <input id="ds-ctc" inputMode="decimal" className="h-10 rounded-grove-control border border-control bg-surface px-3 text-sm [@media(pointer:coarse)]:h-11" />
            <p className="text-small text-text-secondary">For example 12.5 for 12.5 LPA.</p>
          </div>
        </FormSection>
        <div className="grid gap-4 md:grid-cols-2">
          <EmptyState as="h3" title="No applications yet" description="Apply to a job and its progress will appear here." action={{ label: "Browse jobs", href: "#card-types" }} />
          <ErrorState title="We could not load your applications" description="Check your connection and try again. Your filters are kept." retry={{ label: "Try again", onClick: () => {} }} />
        </div>
        <Button variant="outline" onClick={() => setDialog(true)}>Open a dialog</Button>
        <Dialog open={dialog} onClose={() => setDialog(false)} title="Withdraw this application?" description="The recruiter will be told.">
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setDialog(false)}>Keep application</Button>
            <Button variant="destructive" onClick={() => setDialog(false)}>Withdraw application</Button>
          </div>
        </Dialog>
      </section>

      <section aria-labelledby="table" className="space-y-4">
        <h2 id="table" className="text-2xl font-semibold">Table and chart</h2>
        <p className="max-w-prose text-sm text-text-secondary">
          Below 768 px the table becomes stacked cards with the key fact (the name) first. The sort is stated in
          text, filters are removable chips with Clear all, and the total is stated.
        </p>
        <DataTable caption="Members sample" columns={MEMBER_COLUMNS} data={MEMBERS} rowKey={(r) => r.id} stateKey="design-system-members" />
        <ChartFrame
          headingLevel="h3"
          title="Where members spend time"
          unit="Sessions in the last 30 days"
          summary={`${total} sessions. Forums led with ${CHART[0]!.value} (${Math.round((CHART[0]!.value / total) * 100)}%).`}
          table={{ columns: ["Area", "Sessions"], rows: CHART.map((d) => [d.label, d.value]) }}
          legend={
            <ul aria-label="Legend" className="flex flex-wrap gap-x-4 gap-y-1 text-small">
              {CHART.map((d, i) => (
                <li key={d.label} className="flex items-center gap-2">
                  <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${seriesAt(i).swatch}`} />
                  {d.label} <span className="tabular-nums text-text-secondary">{d.value}</span>
                </li>
              ))}
            </ul>
          }
        >
          <div aria-hidden="true" className="flex gap-3">
            {CHART.map((d, i) => (
              <div key={d.label} className="flex flex-1 flex-col items-center gap-1">
                <span className="text-xs tabular-nums">{d.value}</span>
                <div className="flex h-32 w-full items-end">
                  <div className={`w-full rounded-t-grove-tag ${seriesAt(i).swatch}`} style={{ height: `${(d.value / CHART[0]!.value) * 100}%` }} />
                </div>
                <span className="text-xs text-text-secondary">{d.label}</span>
              </div>
            ))}
          </div>
        </ChartFrame>
      </section>

      <section aria-labelledby="steps" className="space-y-4">
        <h2 id="steps" className="text-2xl font-semibold">Multi-step flow</h2>
        <p className="max-w-prose text-sm text-text-secondary">
          Step names, save and continue later, Back keeps entries, a review before submit. Flows also warn before
          unsaved work is lost with <code className="font-grove-mono">useLeaveGuard</code>.
        </p>
        <div className="space-y-4 rounded-grove-card border border-border bg-surface p-4 sm:p-5">
          <Stepper steps={STEPS} current={step} onStepSelect={setStep} />
          {step < 2 ? (
            <p className="text-body">Fields for “{STEPS[step]!.label}” go here.</p>
          ) : (
            <ReviewList
              headingLevel="h3"
              onChange={(id) => setStep(STEPS.findIndex((s) => s.id === id))}
              sections={[
                { stepId: "about", title: "About you", items: [{ label: "Name", value: "Asha Rao" }, { label: "WhatsApp", value: "" }] },
                { stepId: "work", title: "Your work", items: [{ label: "Experience", value: "4 years" }] },
              ]}
            />
          )}
          <StepActions isFirst={step === 0} isLast={step === STEPS.length - 1} onBack={() => setStep((s) => Math.max(0, s - 1))} onNext={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))} onSaveLater={() => {}} submitLabel="Submit profile" />
        </div>
      </section>
    </>
  );
}
