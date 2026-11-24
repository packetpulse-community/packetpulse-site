import { Module } from "@nestjs/common";
import { JwtModule } from "@nestjs/jwt";
import { PassportModule } from "@nestjs/passport";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { AuthController } from "./presentation/controllers/auth.controller";
import { AuthService } from "./application/services/auth.service";
import { AuthCookieService } from "./application/services/auth-cookie.service";
import { TokenService } from "./application/services/token.service";
import { EmailCodeService } from "./application/services/email-code.service";
import { EmailVerificationService } from "./application/services/email-verification.service";
import { AdminActivityLogService } from "../admin/application/services/admin-activity-log.service";
import { CaptchaModule } from "../../common/captcha";
import { NotificationsModule } from "../notifications";
import { UserRepository } from "./domain/repositories/user.repository";
import { UserPrismaRepository } from "./infrastructure/prisma/user.prisma-repository";
import { PasswordPolicyService, BreachRangeClient } from "./application/services/password-policy.service";
import { CredentialProvider } from "./domain/providers/credential-provider";
import { LocalCredentialProvider } from "./infrastructure/local/local-credential.provider";
import { SupabaseCredentialProvider } from "./infrastructure/supabase/supabase-credential.provider";
import { SUPABASE_CLIENT } from "../../common/supabase/supabase-client.provider";
import { ConsentModule } from "../consent/consent.module";
import { JwtStrategy } from "./presentation/strategies/jwt.strategy";
import { JwtAuthGuard } from "./presentation/guards/jwt-auth.guard";
import { RolesGuard } from "./presentation/guards/roles.guard";
import { ApprovedGuard } from "./presentation/guards/approved.guard";
import { EmailVerifiedGuard } from "./presentation/guards/email-verified.guard";
import { MaintenanceGuard } from "./presentation/guards/maintenance.guard";

@Module({
  imports: [
    PassportModule,
    NotificationsModule,
    ConsentModule,
    CaptchaModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.get<string>("JWT_ACCESS_SECRET"),
        signOptions: { expiresIn: config.get<string>("JWT_ACCESS_EXPIRES_IN") },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    // Needs only PrismaService (global). Provided here as well as in AdminModule because AdminModule
    // imports IdentityModule, so importing AdminModule back would be a module cycle.
    AdminActivityLogService,
    AuthCookieService,
    TokenService,
    EmailVerificationService,
    EmailCodeService,
    PasswordPolicyService,
    BreachRangeClient,
    { provide: UserRepository, useClass: UserPrismaRepository },
    {
      provide: CredentialProvider,
      inject: [ConfigService, SUPABASE_CLIENT],
      useFactory: (config: ConfigService, supabase) =>
        config.get<string>("PLATFORM_MODE") === "supabase"
          ? new SupabaseCredentialProvider(supabase)
          : new LocalCredentialProvider(),
    },
    JwtStrategy,
    // Exported so app.module can wire these as the global APP_GUARD chain —
    // identity is the only module allowed to own guards/decorators (plan §3/§4).
    JwtAuthGuard,
    RolesGuard,
    ApprovedGuard,
    EmailVerifiedGuard,
    MaintenanceGuard,
  ],
  exports: [
    UserRepository,
    EmailVerificationService,
    CredentialProvider,
    PasswordPolicyService,
    AuthCookieService,
    JwtAuthGuard,
    RolesGuard,
    ApprovedGuard,
    EmailVerifiedGuard,
    MaintenanceGuard,
  ],
})
export class IdentityModule {}
