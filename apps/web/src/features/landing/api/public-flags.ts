import type { PublicFeatureFlags } from "@packetpulse/types";
import { apiFetch } from "@/shared/api/http-client";

// Server-side read of the public feature switches (GET /feature-flags, no sign-in). `pages.fees` is OFF by
// default, so this FAILS CLOSED: if the call fails, the draft Fees page and the Home "How fees work" link stay
// hidden, so the public site never describes a fee that may not exist yet. (The shared client hook fails OPEN
// for member features on purpose; a public page about money must not.)
export function isFlagOn(res: PublicFeatureFlags | null, key: keyof NonNullable<PublicFeatureFlags["flags"]>): boolean {
  return res?.flags?.[key] === true;
}

export async function feesPageEnabled(): Promise<boolean> {
  try {
    return isFlagOn(await apiFetch<PublicFeatureFlags>("/feature-flags"), "pages.fees");
  } catch {
    return false;
  }
}
