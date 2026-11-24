import { Body, Controller, Get, HttpCode, Post, Req, Res, UnauthorizedException, UseGuards } from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import { Request, Response } from "express";
import { CaptchaGuard } from "../../../../common/captcha";
import { AuthService } from "../../application/services/auth.service";
import { EmailVerificationService } from "../../application/services/email-verification.service";
import { AuthCookieService } from "../../application/services/auth-cookie.service";
import { UserRepository } from "../../domain/repositories/user.repository";
import { toPublicUser } from "../../domain/entities/user.entity";
import { Public } from "../decorators/public.decorator";
import { CurrentUser } from "../decorators/current-user.decorator";
import { SkipEmailVerification } from "../decorators/skip-email-verification.decorator";
import { AllowDeactivated } from "../decorators/allow-deactivated.decorator";
import { AllowDuringMaintenance } from "../decorators/allow-during-maintenance.decorator";
import {
  RegisterDto,
  RegisterAdminDto,
  LoginDto,
  ForgotPasswordDto,
  VerifyOtpDto,
  ResetPasswordDto,
  VerifyEmailDto,
  VerifyEmailCodeDto,
  ResendEmailCodeDto,
  PasswordCheckDto,
} from "../../application/dto/auth.dto";
import { PasswordPolicyService } from "../../application/services/password-policy.service";
import { AccessTokenPayload } from "../../application/services/token.service";
import { RequireFeature } from "../../../feature-flags/require-feature.decorator";

// auth-strict tier (plan §4): brute-force/credential-stuffing defense on the
// endpoints an attacker would actually target.
const AUTH_STRICT = { default: { limit: 5, ttl: 900_000 } };
const PASSWORD_CHECK = { default: { limit: 30, ttl: 900_000 } };
const AUTH_REFRESH = { default: { limit: 20, ttl: 900_000 } };

@Controller("auth")
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly emailVerification: EmailVerificationService,
    private readonly cookies: AuthCookieService,
    private readonly users: UserRepository,
    private readonly passwordPolicy: PasswordPolicyService,
  ) {}

  @Public()
  @Throttle(AUTH_STRICT)
  @UseGuards(CaptchaGuard)
  @RequireFeature("registration.open", "Sign-up")
  @Post("register")
  async register(@Body() dto: RegisterDto, @Req() req: Request) {
    return this.auth.register(dto, { ip: req.ip });
  }

  @Public()
  @Throttle(AUTH_STRICT)
  @Post("register-admin")
  async registerAdmin(@Body() dto: RegisterAdminDto, @Req() req: Request) {
    return this.auth.registerAdmin(dto, { ip: req.ip });
  }

  @Public()
  @Throttle(AUTH_STRICT)
  @AllowDuringMaintenance()
  @UseGuards(CaptchaGuard)
  @Post("login")
  @HttpCode(200)
  async login(@Body() dto: LoginDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const publicUser = await this.auth.login(dto);
    const session = await this.auth.issueSession(publicUser.id, {
      userAgent: req.headers["user-agent"],
      ipAddress: req.ip,
    });
    this.cookies.setAuthCookies(res, session.accessToken, session.refreshToken);
    return { user: session.user };
  }

  @Public()
  @Throttle(AUTH_REFRESH)
  @AllowDuringMaintenance()
  @Post("refresh")
  @HttpCode(200)
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const raw = req.cookies?.refreshToken;
    let session: Awaited<ReturnType<AuthService["refreshSession"]>>;
    try {
      session = await this.auth.refreshSession(raw, {
        userAgent: req.headers["user-agent"],
        ipAddress: req.ip,
      });
    } catch (err) {
      // A dead refresh token can't recover — clear the cookies (incl. the
      // session_active flag the frontend proxy keys on) so the browser stops
      // retrying the refresh on every navigation and simply shows the login page.
      this.cookies.clearAuthCookies(res);
      throw err;
    }
    this.cookies.setAuthCookies(res, session.accessToken, session.refreshToken);
    return { user: session.user };
  }

  @AllowDuringMaintenance()
  @AllowDeactivated()
  @Post("logout")
  @HttpCode(200)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    await this.auth.logout(req.cookies?.refreshToken);
    this.cookies.clearAuthCookies(res);
    return { success: true };
  }

  @AllowDeactivated()
  @Get("me")
  async me(@CurrentUser() current: AccessTokenPayload) {
    const user = await this.users.findById(current.sub);
    // A still-unexpired JWT for a since-deleted user (e.g. an admin who deleted
    // their own account) must not resolve as "200 OK, nobody" — the frontend's
    // getCurrentUser() only treats 401/403 as "not logged in" (session.ts), so a
    // bare `null` body here previously left every /admin/* page trying to
    // res.json() an unparseable empty response instead of cleanly redirecting to
    // /login.
    if (!user) throw new UnauthorizedException("Session user no longer exists");
    return toPublicUser(user);
  }

  // OPEN-13: lets the form say "this password is in a data breach" as soon as the field is left. Public, no
  // account, nothing stored or logged; the same check runs again when the password is actually set. A failed or
  // throttled call just means no early message (the server still checks on submit).
  @Public()
  @Throttle(PASSWORD_CHECK)
  @Post("password-check")
  @HttpCode(200)
  async passwordCheck(@Body() dto: PasswordCheckDto) {
    return { breached: await this.passwordPolicy.isBreached(dto.password) };
  }

  @Public()
  @Throttle(AUTH_STRICT)
  @UseGuards(CaptchaGuard)
  @Post("forgotpassword")
  @HttpCode(200)
  async forgotPassword(@Body() dto: ForgotPasswordDto) {
    await this.auth.forgotPassword(dto.email);
    return { success: true };
  }

  @Public()
  @Throttle(AUTH_STRICT)
  @UseGuards(CaptchaGuard)
  @Post("verifyotp")
  @HttpCode(200)
  async verifyOtp(@Body() dto: VerifyOtpDto) {
    return this.auth.verifyOtp(dto.email, dto.otp);
  }

  @Public()
  @Throttle(AUTH_STRICT)
  @Post("resetpassword")
  @HttpCode(200)
  async resetPassword(@Body() dto: ResetPasswordDto) {
    await this.auth.resetPassword(dto.tempToken, dto.password);
    return { success: true };
  }

  @Public()
  @Throttle(AUTH_STRICT)
  @Post("verify-email")
  @HttpCode(200)
  async verifyEmail(@Body() dto: VerifyEmailDto) {
    await this.auth.verifyEmail(dto.token);
    return { success: true };
  }

  // PRD-001 / API-002: the 6-digit code, public because an unverified member cannot sign in yet.
  // Wrong guesses are counted per address (5 then a 15-minute lock) on top of the per-IP throttle.
  @Public()
  @Throttle(AUTH_STRICT)
  @Post("verify-email-code")
  @HttpCode(200)
  async verifyEmailCode(@Body() dto: VerifyEmailCodeDto) {
    await this.auth.verifyEmailCode(dto.email, dto.code);
    return { success: true };
  }

  // Always { success: true } for any address; see AuthService.resendEmailCode.
  @Public()
  @Throttle(AUTH_STRICT)
  @UseGuards(CaptchaGuard)
  @Post("resend-email-code")
  @HttpCode(200)
  async resendEmailCode(@Body() dto: ResendEmailCodeDto) {
    await this.auth.resendEmailCode(dto.email);
    return { success: true };
  }

  @SkipEmailVerification()
  @Throttle(AUTH_STRICT)
  @Post("resend-verification")
  @HttpCode(200)
  async resendVerification(@CurrentUser() current: AccessTokenPayload) {
    const user = await this.users.findById(current.sub);
    // Approved users only — a pending account's first verification link is sent
    // by the admin approval itself, never on request.
    if (user && user.isApproved && !user.emailVerified) {
      await this.emailVerification.send(user.id, user.email, "reminder");
    }
    return { success: true };
  }
}
