import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { APP_FILTER, APP_GUARD, APP_PIPE } from "@nestjs/core";
import { ThrottlerModule, ThrottlerGuard } from "@nestjs/throttler";
import { ZodValidationPipe } from "nestjs-zod";
import { validateEnv } from "./common/config/env.schema";
import { PrismaModule } from "./prisma/prisma.module";
import { ObservabilityLoggerModule } from "./observability/logging/logger.module";
import { HealthModule } from "./observability/health/health.module";
import { IdentityModule } from "./modules/identity";
import { JwtAuthGuard } from "./modules/identity/presentation/guards/jwt-auth.guard";
import { RolesGuard } from "./modules/identity/presentation/guards/roles.guard";
import { ApprovedGuard } from "./modules/identity/presentation/guards/approved.guard";
import { MaintenanceGuard } from "./modules/identity/presentation/guards/maintenance.guard";
import { SiteStatusModule } from "./common/site-status/site-status.module";
import { UsersModule } from "./modules/users";
import { BlogsModule } from "./modules/blogs";
import { CategoriesModule } from "./modules/categories";
import { ResourcesModule } from "./modules/resources";
import { RecordingsModule } from "./modules/recordings";
import { ForumsModule } from "./modules/forums";
import { QuizzesModule } from "./modules/quizzes";
import { AdminModule } from "./modules/admin";
import { RedisModule } from "./common/redis/redis.module";
import { RedisModeModule } from "./common/redis/redis-mode";
import { JobsCoreModule } from "./common/jobs";
import { SupabaseModule } from "./common/supabase/supabase.module";
import { NotificationsModule } from "./modules/notifications";
import { RealtimeModule } from "./modules/realtime";
import { NetworkToolsModule } from "./modules/network-tools";
import { DashboardModule } from "./modules/dashboard";
import { LogsModule } from "./modules/logs";
import { FilesModule } from "./modules/files";
import { SkillsModule } from "./modules/skills";
import { ConsentModule } from "./modules/consent";
import { OnboardingModule } from "./modules/onboarding";
import { FeatureFlagsModule } from "./modules/feature-flags";
import { DataRightsModule } from "./modules/data-rights";
import { ResumesModule } from "./modules/resumes";
import { AllExceptionsFilter } from "./common/errors";
import { ServerTimingModule } from "./common/server-timing";

// Feature modules land here as they're built (migration plan phases). Global guard
// chain — JwtAuthGuard → MaintenanceGuard → RolesGuard → ApprovedGuard, with @Public() opting a route
// out entirely (plan §4) — plus a global ThrottlerGuard so no route is accidentally
// unlimited (plan §4 rate-limit tiers, overridden per-route via @Throttle).
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 300 }]), // global read-standard default
    PrismaModule,
    ServerTimingModule,
    SiteStatusModule,
    SupabaseModule,
    RedisModeModule.forRoot(),
    JobsCoreModule.forRoot(),
    RedisModule,
    ObservabilityLoggerModule,
    HealthModule,
    NotificationsModule,
    RealtimeModule,
    IdentityModule,
    UsersModule,
    BlogsModule,
    CategoriesModule,
    ResourcesModule,
    RecordingsModule,
    ForumsModule,
    QuizzesModule,
    AdminModule,
    NetworkToolsModule,
    DashboardModule,
    LogsModule,
    FilesModule,
    SkillsModule,
    ConsentModule,
    OnboardingModule,
    FeatureFlagsModule,
    DataRightsModule,
    ResumesModule,
  ],
  providers: [
    { provide: APP_PIPE, useClass: ZodValidationPipe },
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    // Before Roles/Approved so a maintenance 503 wins over a role/approval 403.
    { provide: APP_GUARD, useClass: MaintenanceGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_GUARD, useClass: ApprovedGuard },
  ],
})
export class AppModule {}
