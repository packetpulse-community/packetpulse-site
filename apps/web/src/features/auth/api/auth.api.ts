import { apiFetchClient } from "@/shared/api/http-client";
import type {
  LoginDto,
  RegisterDto,
  ForgotPasswordDto,
  VerifyOtpDto,
  ResetPasswordDto,
  VerifyEmailCodeDto,
  ResendEmailCodeDto,
  PasswordCheckDto,
} from "@packetpulse/types";
import type { SessionUser } from "@/shared/auth/session";

export const authApi = {
  login: (dto: LoginDto) => apiFetchClient<{ user: SessionUser }>("/auth/login", { method: "POST", body: JSON.stringify(dto) }),
  register: (dto: RegisterDto) => apiFetchClient<SessionUser & { emailCodeSent: boolean }>("/auth/register", { method: "POST", body: JSON.stringify(dto) }),
  logout: () => apiFetchClient<{ success: boolean }>("/auth/logout", { method: "POST" }),
  forgotPassword: (dto: ForgotPasswordDto) =>
    apiFetchClient<{ success: boolean }>("/auth/forgotpassword", { method: "POST", body: JSON.stringify(dto) }),
  verifyOtp: (dto: VerifyOtpDto) => apiFetchClient<{ tempToken: string }>("/auth/verifyotp", { method: "POST", body: JSON.stringify(dto) }),
  resetPassword: (dto: ResetPasswordDto) =>
    apiFetchClient<{ success: boolean }>("/auth/resetpassword", { method: "POST", body: JSON.stringify(dto) }),
  verifyEmail: (token: string) =>
    apiFetchClient<{ success: boolean }>("/auth/verify-email", { method: "POST", body: JSON.stringify({ token }) }),
  verifyEmailCode: (dto: VerifyEmailCodeDto) =>
    apiFetchClient<{ success: boolean }>("/auth/verify-email-code", { method: "POST", body: JSON.stringify(dto) }),
  resendEmailCode: (dto: ResendEmailCodeDto) =>
    apiFetchClient<{ success: boolean }>("/auth/resend-email-code", { method: "POST", body: JSON.stringify(dto) }),
  // Asks whether a password is in a known breach, once the field is left. Fails soft: the caller ignores errors.
  passwordCheck: (dto: PasswordCheckDto) =>
    apiFetchClient<{ breached: boolean }>("/auth/password-check", { method: "POST", body: JSON.stringify(dto) }),
  resendVerification: () => apiFetchClient<{ success: boolean }>("/auth/resend-verification", { method: "POST" }),
};
