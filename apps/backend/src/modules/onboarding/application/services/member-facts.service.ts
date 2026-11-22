import { Injectable, NotFoundException } from "@nestjs/common";
import type { MemberFacts } from "@packetpulse/types";
import { PrismaService } from "../../../../prisma/prisma.service";

// Gathers what the required-details rules (packages/types profile-completeness.ts) need to know
// about one member, from their own record only. The rules themselves live in the shared package so
// the API, the web screens and the tests cannot disagree about them.
@Injectable()
export class MemberFactsService {
  constructor(private readonly prisma: PrismaService) {}

  async forMember(userId: string): Promise<{ facts: MemberFacts; onboardingCompletedAt: Date | null }> {
    const [user, skillCount, resume] = await Promise.all([
      this.prisma.user.findUnique({ where: { id: userId }, include: { socialLinks: { select: { linkedin: true } } } }),
      this.prisma.memberSkill.count({ where: { userId, skill: { status: "active" } } }),
      this.prisma.resume.findFirst({ where: { userId, activeSlot: "current" }, select: { id: true, status: true } }),
    ]);
    if (!user) throw new NotFoundException("Account not found");
    const pendingSuggestions = resume ? await this.prisma.resumeSuggestion.count({ where: { resumeId: resume.id, status: "pending" } }) : 0;
    return {
      onboardingCompletedAt: user.onboardingCompletedAt,
      facts: {
        firstName: user.firstName,
        lastName: user.lastName,
        emailVerified: user.emailVerified,
        candidateType: user.candidateType,
        candidateTypeConfirmed: user.candidateTypeConfirmedAt !== null,
        dateOfBirth: user.dateOfBirth ? user.dateOfBirth.toISOString().slice(0, 10) : null,
        yearsOfExperience: user.yearsOfExperience,
        domain: user.domain,
        domainOther: user.domainOther,
        targetRole: user.targetRole,
        careerGoals: user.careerGoals,
        bio: user.bio,
        skillCount,
        linkedin: user.socialLinks?.linkedin ?? null,
        whatsappNumber: user.whatsappNumber,
        currentCompany: user.currentCompany,
        currentCtc: user.currentCtc,
        noticePeriodDays: user.noticePeriodDays,
        resume: { hasCurrent: resume !== null, ready: resume?.status === "ready", pendingSuggestions },
      },
    };
  }
}
