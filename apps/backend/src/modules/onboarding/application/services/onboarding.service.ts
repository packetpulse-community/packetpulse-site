import { BadRequestException, Injectable } from "@nestjs/common";
import {
  ONBOARDING_ITEM_LABELS,
  STEP_OF_ITEM,
  buildProfileSummary,
  type MemberFacts,
  type OnboardingStatus,
  type OnboardingStep,
  type ProfileSummary,
} from "@packetpulse/types";
import { PrismaService } from "../../../../prisma/prisma.service";
import type { SaveOnboardingDto } from "../dto/onboarding.dto";
import { MemberFactsService } from "./member-facts.service";

// TASK-023 / PRD-002 / PRD-003 / PRD-005 / PRD-006 / API-006 / TEST-003. The required details are
// saved step by step, so the flow can be left and resumed; what is still missing is always computed
// from what is stored (packages/types profile-completeness.ts), never from a client-side step
// counter. Skills are saved through the existing skill picker (PUT /skills/mine) and only counted
// here. Compensation (CTC, notice period), date of birth and contact details are returned to the
// member's own record only (SEC-02): this service has no route that returns another member's.
@Injectable()
export class OnboardingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly facts: MemberFactsService,
  ) {}

  private toStatus(f: MemberFacts, completedAt: Date | null): OnboardingStatus {
    const summary = buildProfileSummary(f);
    const first = summary.missing[0];
    const nextStep: OnboardingStep | null = completedAt ? null : first ? STEP_OF_ITEM[first] : "resume";
    return {
      complete: completedAt !== null,
      completedAt: completedAt?.toISOString() ?? null,
      missing: summary.missing,
      applyBlocked: summary.applyBlocked,
      nextStep,
      candidateType: summary.candidateType,
      candidateTypeNeedsConfirmation: summary.candidateTypeNeedsConfirmation,
      values: {
        dateOfBirth: f.dateOfBirth,
        yearsOfExperience: f.yearsOfExperience,
        domain: f.domain,
        domainOther: f.domainOther,
        targetRole: f.targetRole,
        careerGoals: f.careerGoals,
        linkedin: f.linkedin,
        whatsappNumber: f.whatsappNumber,
        currentCompany: f.currentCompany,
        currentCtc: f.currentCtc,
        noticePeriodDays: f.noticePeriodDays,
        skillCount: f.skillCount,
      },
    };
  }

  async status(userId: string): Promise<OnboardingStatus> {
    const { facts, onboardingCompletedAt } = await this.facts.forMember(userId);
    return this.toStatus(facts, onboardingCompletedAt);
  }

  /** The completeness and recruiter-readiness view (PRD-008) plus the apply gate, for the dashboard and profile. */
  async summary(userId: string): Promise<ProfileSummary> {
    const { facts } = await this.facts.forMember(userId);
    return buildProfileSummary(facts);
  }

  /** Saves any subset of the details. A blank optional value clears it. Does not mark the flow complete. */
  async save(userId: string, dto: SaveOnboardingDto): Promise<OnboardingStatus> {
    const data: Record<string, unknown> = {};
    const has = (key: keyof SaveOnboardingDto) => key in (dto as object) && dto[key] !== undefined;
    if (has("candidateType")) {
      // Choosing (or confirming) is the member's own act: it is no longer only a proposal (PRD-002).
      data.candidateType = dto.candidateType;
      data.candidateTypeConfirmedAt = new Date();
    }
    // PRD-004 / OPEN-20: the schema already refuses a date that makes the member under 18, so an
    // under-18 date of birth is never stored.
    if (has("dateOfBirth")) data.dateOfBirth = new Date(`${dto.dateOfBirth}T00:00:00Z`);
    if (has("yearsOfExperience")) data.yearsOfExperience = dto.yearsOfExperience;
    if (has("domain")) {
      data.domain = dto.domain;
      if (dto.domain !== "other") data.domainOther = null;
    }
    if (has("domainOther")) data.domainOther = dto.domainOther === "" ? null : dto.domainOther;
    if (has("targetRole")) data.targetRole = dto.targetRole;
    if (has("careerGoals")) data.careerGoals = dto.careerGoals === "" ? null : dto.careerGoals;
    if (has("currentCompany")) data.currentCompany = dto.currentCompany === "" ? null : dto.currentCompany;
    if (has("currentCtc")) data.currentCtc = dto.currentCtc;
    if (has("noticePeriodDays")) data.noticePeriodDays = dto.noticePeriodDays;
    // `whatsappNumber` arrives already normalised to E.164, or undefined when blank. The key being
    // present in the body (even as "") means "set or clear"; an absent key leaves it alone.
    if ("whatsappNumber" in (dto as object)) data.whatsappNumber = dto.whatsappNumber ?? null;

    const linkedin = (dto as { linkedin?: string }).linkedin;
    await this.prisma.$transaction(async (tx) => {
      if (Object.keys(data).length > 0) await tx.user.update({ where: { id: userId }, data });
      if (linkedin !== undefined) {
        await tx.userSocialLinks.upsert({
          where: { userId },
          create: { userId, linkedin: linkedin === "" ? null : linkedin },
          update: { linkedin: linkedin === "" ? null : linkedin },
        });
      }
    });
    return this.status(userId);
  }

  /** Marks the flow done when nothing required is missing; otherwise lists what is missing (TEST-003). */
  async complete(userId: string): Promise<OnboardingStatus> {
    const { facts, onboardingCompletedAt } = await this.facts.forMember(userId);
    const current = this.toStatus(facts, onboardingCompletedAt);
    if (current.complete) return current;
    if (current.missing.length > 0) {
      throw new BadRequestException({
        statusCode: 400,
        message: `Please finish: ${current.missing.map((m) => ONBOARDING_ITEM_LABELS[m]).join(", ")}.`,
        missing: current.missing,
      });
    }
    await this.prisma.user.update({ where: { id: userId }, data: { onboardingCompletedAt: new Date() } });
    return this.status(userId);
  }
}
