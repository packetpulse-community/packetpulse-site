import { apiFetch, apiFetchClient } from "@/shared/api/http-client";
import type { OnboardingStatus, ProfileSummary, SaveOnboardingInput } from "@packetpulse/types";

export type { OnboardingStatus, ProfileSummary };

export const onboardingKeys = { status: ["onboarding", "status"] as const, summary: ["onboarding", "summary"] as const };

export const onboardingServerApi = {
  status: (cookieHeader = "") => apiFetch<OnboardingStatus>("/onboarding", { cookieHeader }),
  summary: (cookieHeader = "") => apiFetch<ProfileSummary>("/onboarding/summary", { cookieHeader }),
};

// The body is the form's parsed values; the server parses it again (API-006).
export const onboardingClientApi = {
  status: () => apiFetchClient<OnboardingStatus>("/onboarding"),
  summary: () => apiFetchClient<ProfileSummary>("/onboarding/summary"),
  save: (dto: SaveOnboardingInput) => apiFetchClient<OnboardingStatus>("/onboarding", { method: "PUT", body: JSON.stringify(dto) }),
  complete: () => apiFetchClient<OnboardingStatus>("/onboarding/complete", { method: "POST", body: "{}" }),
};
