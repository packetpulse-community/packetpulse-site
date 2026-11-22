import { BadgeCheck, BookOpen, Briefcase, ClipboardCheck, FlaskConical, MessagesSquare, Sprout, type LucideIcon } from "lucide-react";
import type { ModuleId } from "@/shared/theme/module-scope";

// The product loop (DEC-001): "Learn, Practice, Prove, Verify, Connect, Get Hired, Grow is the test for
// every feature". Doc 1 s2.1: Connect is the community and the bridge to employers; Learn and Practice are
// courses and labs; Grow is continued contribution, mentoring and new skills; Prove and Verify sit between
// them and make the connection credible. One list, used by Home (explains it) and the Dashboard (tracks it).
//
// `availability` is what exists in the product TODAY. "available": the member can do something real for this
// stage now. "coming": the feature is not built yet, so every screen says so in words and never shows progress.
export type LoopStageId = "learn" | "practice" | "prove" | "verify" | "connect" | "get-hired" | "grow";

export interface LoopStageDef {
  id: LoopStageId;
  label: string;
  /** Colour identity of the stage's card (Doc 2 s4.2): identifies function, never a whole page. */
  module: ModuleId;
  icon: LucideIcon;
  /** One plain sentence: what this stage is. */
  what: string;
  availability: "available" | "coming";
  /** What can be done today, or what is missing. Shown on Home. */
  today: string;
  /** Where "today" leads, when something exists. */
  href?: string;
  linkLabel?: string;
}

export const LOOP_STAGES: readonly LoopStageDef[] = [
  {
    id: "learn",
    label: "Learn",
    module: "learning",
    icon: BookOpen,
    what: "Build knowledge with guides, recorded sessions and, later, courses.",
    availability: "available",
    today: "Guides and recorded sessions are open now. Structured courses are not available yet.",
    href: "/resources",
    linkLabel: "Browse resources",
  },
  {
    id: "practice",
    label: "Practice",
    module: "learning",
    icon: FlaskConical,
    what: "Work through hands-on troubleshooting labs.",
    availability: "coming",
    today: "Labs are not available yet.",
  },
  {
    id: "prove",
    label: "Prove",
    module: "learning",
    icon: ClipboardCheck,
    what: "Take an assessment and show what you can do.",
    availability: "available",
    today: "Quizzes that issue a certificate are open now.",
    href: "/quizzes",
    linkLabel: "See assessments",
  },
  {
    id: "verify",
    label: "Verify",
    module: "community",
    icon: BadgeCheck,
    what: "A reviewer checks the evidence behind a skill, so the label can be trusted.",
    availability: "coming",
    today: "Skill verification is not available yet. Skills you list are shown as self declared.",
  },
  {
    id: "connect",
    label: "Connect",
    module: "community",
    icon: MessagesSquare,
    what: "Join the community, help others and, later, reach employers.",
    availability: "available",
    today: "Forums and blogs are open now. The bridge to employers is not available yet.",
    href: "/forums",
    linkLabel: "Open the forums",
  },
  {
    id: "get-hired",
    label: "Get hired",
    module: "recruitment",
    icon: Briefcase,
    what: "Apply for roles with your evidence and be forwarded to employers.",
    availability: "coming",
    today: "Jobs and applications are not available yet.",
  },
  {
    id: "grow",
    label: "Grow",
    module: "community",
    icon: Sprout,
    what: "Keep contributing, mentor others and pick up new skills after you are hired.",
    availability: "coming",
    today: "Mentoring is not available yet.",
  },
];

export const LOOP_STAGE_BY_ID: Readonly<Record<LoopStageId, LoopStageDef>> = Object.fromEntries(
  LOOP_STAGES.map((s) => [s.id, s]),
) as Record<LoopStageId, LoopStageDef>;
