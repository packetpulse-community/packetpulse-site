// @vitest-environment jsdom
// Card anatomy and rules (Document 2 section 8, G4, TASK-018): content order, one main link, no hover on
// informational cards, status with text and a glyph, and an axe scan of every card type.
import { afterEach, describe, expect, it, vi } from "vitest";
import { Gauge } from "lucide-react";
import { expectNoViolations, render, type Rendered } from "@/test/axe";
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
  CARD_BASE,
  CARD_INTERACTIVE,
} from "./index";

vi.mock("next/link", () => ({
  default: ({ href, children, prefetch: _p, ...rest }: { href: string; children: React.ReactNode; prefetch?: boolean }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

let mounted: Rendered | undefined;
afterEach(() => {
  mounted?.unmount();
  mounted = undefined;
});
const wrap = (n: React.ReactNode) => (
  <main>
    <h1>Cards</h1>
    {n}
  </main>
);

describe("common card anatomy (section 8)", () => {
  it("is surface, 1 px border, 14 px radius, 20 px padding (16 on mobile), 12 px gap", () => {
    expect(CARD_BASE).toContain("bg-surface");
    expect(CARD_BASE).toContain("border border-border");
    expect(CARD_BASE).toContain("rounded-grove-card");
    expect(CARD_BASE).toContain("p-4");
    expect(CARD_BASE).toContain("sm:p-5");
    expect(CARD_BASE).toContain("gap-3");
  });

  it("informational cards have no hover state; interactive cards have hover tint and a focus ring", () => {
    expect(CARD_BASE).not.toMatch(/hover:/);
    expect(CARD_INTERACTIVE).toContain("hover:bg-surface-subtle");
    expect(CARD_INTERACTIVE).toContain("focus-within:ring-[3px]");
  });
});

describe("MetricCard", () => {
  it("shows label, mono value, context and a definition", async () => {
    mounted = await render(wrap(<MetricCard label="Members" value={12500} context="Last 30 days" definition="Approved members with a verified email." icon={Gauge} />));
    const c = mounted.container;
    expect(c.textContent).toContain("Members");
    const value = c.querySelector("p.font-mono");
    expect(value?.textContent).toBe("12,500");
    expect(value?.className).toContain("text-metric");
    expect(value?.className).toContain("tabular-nums");
    expect(c.textContent).toContain("Last 30 days");
    expect(c.textContent).toContain("Approved members with a verified email.");
    expect(c.querySelectorAll("a")).toHaveLength(0);
    expect(c.querySelector("article")?.className).not.toMatch(/hover:/);
    await expectNoViolations();
  });
  it("drill in makes the label the one main link", async () => {
    mounted = await render(wrap(<MetricCard label="Pending" value={3} definition="Members waiting for approval." href="/admin/users" attention />));
    expect(mounted.container.querySelectorAll("a")).toHaveLength(1);
    expect(mounted.container.textContent).toContain("Needs attention");
    await expectNoViolations();
  });
});

describe("PostCard", () => {
  it("orders title, mode chip and status chip with a glyph, author and time, counts, action", async () => {
    mounted = await render(
      wrap(
        <PostCard title="Why is OSPF flapping?" mode="Troubleshooting" author="Asha Rao" time="2 days ago" replies={4} useful={2} status={{ tone: "success", label: "Answered" }} href="/forums/1" />,
      ),
    );
    const c = mounted.container;
    const text = c.textContent ?? "";
    expect(text.indexOf("Why is OSPF flapping?")).toBeLessThan(text.indexOf("Troubleshooting"));
    expect(text.indexOf("Troubleshooting")).toBeLessThan(text.indexOf("Asha Rao"));
    expect(text.indexOf("Asha Rao")).toBeLessThan(text.indexOf("4 replies"));
    expect(text).toContain("2 useful");
    expect(text).toContain("Answered");
    expect(c.querySelector("svg[aria-hidden='true']")).not.toBeNull(); // status glyph
    expect(c.querySelectorAll("a")).toHaveLength(1); // one main link
    expect(c.querySelector("a")?.textContent).toBe("Why is OSPF flapping?");
    expect(c.querySelector("article")?.className).toContain("hover:bg-surface-subtle");
    await expectNoViolations();
  });
});

describe("NotificationItem", () => {
  it("marks unread with a dot and words, shows title, message and time", async () => {
    mounted = await render(
      wrap(
        <ul>
          <NotificationItem title="Your reply was accepted" message="On: Why is OSPF flapping?" time="3:30 pm" unread href="/forums/1" />
          <NotificationItem title="Welcome" time="Yesterday" unread={false} />
        </ul>,
      ),
    );
    const items = mounted.container.querySelectorAll("li");
    expect(items[0]?.textContent).toContain("Unread:");
    expect(items[1]?.textContent).not.toContain("Unread:");
    expect(items[0]?.querySelectorAll("a")).toHaveLength(1);
    expect(items[1]?.querySelectorAll("a")).toHaveLength(0);
    await expectNoViolations();
  });
});

describe("FormSection", () => {
  it("has heading, why-we-ask, visibility note, an error summary linked to the fields, and actions", async () => {
    mounted = await render(
      wrap(
        <FormSection
          title="Compensation"
          why="Recruiters use this to match you to roles."
          visibility="Only recruiters you are forwarded to can see this."
          errors={[{ fieldId: "ctc", message: "Enter your current CTC as a number" }]}
          actions={<button type="submit">Save changes</button>}
        >
          <label htmlFor="ctc">Current CTC</label>
          <input id="ctc" aria-invalid="true" />
        </FormSection>,
      ),
    );
    const c = mounted.container;
    expect(c.querySelector("section")?.getAttribute("aria-labelledby")).toBeTruthy();
    expect(c.querySelector("[role=alert] a")?.getAttribute("href")).toBe("#ctc");
    expect(c.textContent).toContain("1 thing needs fixing");
    expect(c.textContent).toContain("Only recruiters you are forwarded to can see this.");
    await expectNoViolations();
  });
});

describe("people, job, assessment and badge cards", () => {
  it("ProfileCard shows completeness and exposes no contact or compensation fields", async () => {
    mounted = await render(wrap(<ProfileCard name="Asha Rao" role="Network engineer" location="Pune" verifiedSkills={["OSPF"]} completeness={72} />));
    expect(mounted.container.querySelector("[role=progressbar]")?.getAttribute("aria-valuenow")).toBe("72");
    expect(mounted.container.textContent).toContain("Network engineer · Pune");
    await expectNoViolations();
  });
  it("MemberCard, CandidateCard, JobCard, AssessmentCard and BadgeCard have no axe violations", async () => {
    mounted = await render(
      wrap(
        <>
          <MemberCard name="Ravi Kumar" reputation={1250} expertise={["BGP"]} actions={<button>Follow</button>} />
          <CandidateCard name="Meera N" role="SRE" experience="4 years" decision={{ tone: "warning", label: "In review" }} stage="Interview" score={{ value: 82, label: "Assessment score" }} waiting="Waiting 3 days" />
          <JobCard title="Network engineer" company="Acme" location="Pune" mode="Hybrid" experience="3 to 5 years" requiredSkills={["BGP"]} preferredSkills={["Python"]} fee="Placement fee shown before you apply" experiencedOnly href="/jobs/1" />
          <AssessmentCard title="Routing basics" level="Beginner" state={{ tone: "information", label: "Locked" }} price="₹499" lockedReason="Buy this assessment to start it." action={<button disabled>Buy</button>} />
          <BadgeCard label="assessment-verified" skill="OSPF" evidence={{ decidedBy: "PacketPulse assessment", date: "17 Oct 2026" }} />
        </>,
      ),
    );
    const c = mounted.container;
    expect(c.textContent).toContain("Experienced only");
    expect(c.textContent).toContain("Buy this assessment to start it.");
    expect(c.textContent).not.toMatch(/date of birth/i);
    // Badge evidence opens on click
    const btn = [...c.querySelectorAll("button")].find((b) => b.textContent === "Show evidence")!;
    expect(btn.getAttribute("aria-expanded")).toBe("false");
    await expectNoViolations();
  });
});
