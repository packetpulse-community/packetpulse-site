// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { expectNoViolations, render, type Rendered } from "@/test/axe";
import { ReviewList, StepActions, Stepper } from "./Stepper";

const steps = [
  { id: "about", label: "About you" },
  { id: "work", label: "Your work" },
  { id: "skills", label: "Skills" },
  { id: "review", label: "Review" },
];

let mounted: Rendered | undefined;
afterEach(() => {
  mounted?.unmount();
  mounted = undefined;
});

describe("Stepper (DES-012, Doc 2 section 10)", () => {
  it("shows every step name and says where the person is, in words", async () => {
    mounted = await render(
      <main>
        <h1>Set up your profile</h1>
        <Stepper steps={steps} current={1} />
      </main>,
    );
    const c = mounted.container;
    const items = [...c.querySelectorAll("ol > li")];
    expect(items).toHaveLength(4);
    for (const s of steps) expect(c.textContent).toContain(s.label);
    expect(c.textContent).toContain("Step 2 of 4: Your work");
    expect(items[0]!.textContent).toContain("Completed");
    expect(items[1]!.textContent).toContain("Current step");
    expect(items[2]!.textContent).toContain("Not started yet");
    expect(items[1]!.getAttribute("aria-current")).toBe("step");
    expect(items.filter((i) => i.hasAttribute("aria-current"))).toHaveLength(1);
    await expectNoViolations();
  });

  it("lets a person go back to a completed step only", async () => {
    const onSelect = vi.fn();
    mounted = await render(<Stepper steps={steps} current={2} onStepSelect={onSelect} />);
    const buttons = mounted.container.querySelectorAll("ol button");
    expect(buttons).toHaveLength(2); // steps 1 and 2 are completed; the current and later steps are not buttons
    await act(async () => (buttons[0] as HTMLElement).click());
    expect(onSelect).toHaveBeenCalledWith(0);
  });
});

describe("StepActions", () => {
  it("has no Back on the first step, shows Save and continue later, and Submit on the last", async () => {
    const onBack = vi.fn();
    const onNext = vi.fn();
    const onSave = vi.fn();
    mounted = await render(<StepActions isFirst isLast={false} onBack={onBack} onNext={onNext} onSaveLater={onSave} />);
    const labels = () => [...mounted!.container.querySelectorAll("button")].map((b) => b.textContent);
    expect(labels()).toEqual(["Save and continue later", "Continue"]);
    mounted.unmount();
    mounted = await render(<StepActions isFirst={false} isLast onBack={onBack} onNext={onNext} submitLabel="Submit profile" />);
    expect(labels()).toEqual(["Back", "Submit profile"]);
    await act(async () => (mounted!.container.querySelectorAll("button")[0] as HTMLElement).click());
    expect(onBack).toHaveBeenCalled();
    await expectNoViolations();
  });

  it("blocks repeat clicks while working", async () => {
    mounted = await render(<StepActions isFirst={false} isLast onBack={() => {}} onNext={() => {}} pending />);
    for (const b of mounted.container.querySelectorAll("button")) expect((b as HTMLButtonElement).disabled).toBe(true);
  });
});

describe("ReviewList", () => {
  it("lists every answer by step with Change, and shows Not provided for blanks", async () => {
    const onChange = vi.fn();
    mounted = await render(
      <main>
        <h1>Review</h1>
        <ReviewList
          onChange={onChange}
          sections={[
            { stepId: "about", title: "About you", items: [{ label: "Name", value: "Asha Rao" }, { label: "WhatsApp", value: "" }] },
            { stepId: "work", title: "Your work", items: [{ label: "Years of experience", value: 0 }] },
          ]}
        />
      </main>,
    );
    const c = mounted.container;
    expect(c.textContent).toContain("Asha Rao");
    expect(c.textContent).toContain("Not provided");
    expect(c.textContent).toContain("Years of experience0"); // a real zero is shown, not hidden
    await act(async () => (c.querySelector("button[aria-label='Change Your work']") as HTMLElement).click());
    expect(onChange).toHaveBeenCalledWith("work");
    await expectNoViolations();
  });
});
