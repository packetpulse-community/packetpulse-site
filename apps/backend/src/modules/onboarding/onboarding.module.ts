import { Module } from "@nestjs/common";
import { OnboardingController } from "./presentation/controllers/onboarding.controller";
import { OnboardingService } from "./application/services/onboarding.service";
import { MemberFactsService } from "./application/services/member-facts.service";

@Module({ controllers: [OnboardingController], providers: [OnboardingService, MemberFactsService], exports: [OnboardingService, MemberFactsService] })
export class OnboardingModule {}
