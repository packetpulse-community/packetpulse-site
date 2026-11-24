import { z } from "zod";
import { RequiredReasonSchema } from "./admin";

// Feature switches (TASK-047). The registry itself (defaults, descriptions, who may change a
// flag) lives in the backend; these are the names and wire shapes shared with the web app.
export const FEATURE_FLAG_KEYS = [
  "registration.open",
  "forums.posting",
  "quizzes.attempts",
  "resources.uploads",
  "files.uploads",
  "blogs.comments",
  "notifications.email",
  "onboarding.instant_access",
  "data_rights.export",
  "resumes.upload",
  "pages.fees",
  "infrastructure.redis",
] as const;
export type FeatureFlagKey = (typeof FEATURE_FLAG_KEYS)[number];

/** Where a flag's current value comes from. */
export type FeatureFlagSource = "default" | "override" | "site_settings";

/** GET /feature-flags: only the flags marked public, as key -> on/off. */
export interface PublicFeatureFlags {
  flags: Partial<Record<FeatureFlagKey, boolean>>;
}

/** GET /admin/feature-flags: one row per flag in the registry. */
export interface AdminFeatureFlag {
  key: FeatureFlagKey;
  description: string;
  defaultValue: boolean;
  enabled: boolean;
  /** True when the current value differs from the default because staff changed it. */
  overridden: boolean;
  /** Exposed to the web app through the public endpoint. */
  public: boolean;
  /** Permission needed to change it. */
  changePermission: string;
  source: FeatureFlagSource;
  updatedAt: string | null;
  updatedBy: string | null;
}

export const UpdateFeatureFlagSchema = z.object({
  enabled: z.boolean(),
  reason: RequiredReasonSchema,
});
export type UpdateFeatureFlagDto = z.infer<typeof UpdateFeatureFlagSchema>;

/** Error body extra for FEATURE_DISABLED: which switch blocked the call. */
export interface FeatureDisabledErrorExtra {
  feature: FeatureFlagKey;
}

/** One background queue's depth, for the Redis switch page (waiting jobs are due now, delayed ones are scheduled). */
export interface QueueDepth {
  queue: string;
  waiting: number;
  delayed: number;
  active: number;
  failed: number;
}

/**
 * GET /admin/infrastructure/redis. `current` is what this process booted with; `pending` is what the
 * switch says now. The mode is only read when the backend starts, so a difference means a restart is needed.
 */
export interface RedisModeStatus {
  current: { mode: "on" | "off"; source: "env" | "flag" | "default" };
  pending: { mode: "on" | "off"; updatedAt: string | null; updatedBy: string | null };
  /** True when REDIS_MODE is set in the environment: it wins over the switch. */
  envOverride: boolean;
  /** Which job driver is running: bullmq (Redis) or postgres (Redis off). */
  driver: "bullmq" | "postgres";
  restartRequired: boolean;
  queues: QueueDepth[];
  /** Jobs still waiting or delayed across queues: finish or accept losing the timing of these before switching. */
  openJobs: number;
}
