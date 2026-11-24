import { createHash } from "node:crypto";
import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { ZodError } from "zod";
import { ZodValidationException } from "nestjs-zod";
import { PASSWORD_BREACHED_MESSAGE } from "@packetpulse/types";

export const BREACH_RANGE_URL = "https://api.pwnedpasswords.com/range/";
const DEFAULT_TIMEOUT_MS = 2000;

/**
 * The only thing that talks to the breach service. Kept separate so tests replace it with a fake and no test
 * ever calls the real service. It is given the first 5 characters of a SHA-1 hash, never the password.
 */
@Injectable()
export class BreachRangeClient {
  async fetchRange(prefix: string, timeoutMs: number): Promise<string> {
    const res = await fetch(`${BREACH_RANGE_URL}${prefix}`, {
      // Padding makes every response about the same size, so its length does not hint at the hash.
      headers: { "Add-Padding": "true", "User-Agent": "packetpulse-password-check" },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.text();
  }
}

/**
 * Known-breached-password check for every place a password is SET (OPEN-13, Document 1 section 10.9, approved
 * 22 Nov 2026): register, admin sign-up, reset password and change password. It is not run at sign-in and no
 * existing member is made to change a password.
 *
 * k-anonymity range method: we send the first 5 hex characters of the SHA-1 of the password and compare the
 * returned suffixes here. The password and the full hash never leave this server.
 * Fails OPEN: if the service is slow, down or answers badly, the password is accepted and a warning is logged,
 * so an outside outage can never block registration or recovery.
 */
@Injectable()
export class PasswordPolicyService {
  private readonly logger = new Logger(PasswordPolicyService.name);

  constructor(
    private readonly config: ConfigService,
    private readonly range: BreachRangeClient,
  ) {}

  /** PASSWORD_BREACH_CHECK: "on" or "off". Default on; under NODE_ENV=test default off so tests never use the network. */
  isEnabled(): boolean {
    const raw = this.config.get<string>("PASSWORD_BREACH_CHECK")?.trim().toLowerCase();
    if (raw === "on") return true;
    if (raw === "off") return false;
    return this.config.get<string>("NODE_ENV") !== "test";
  }

  private timeoutMs(): number {
    const n = Number(this.config.get<string>("PASSWORD_BREACH_TIMEOUT_MS"));
    return Number.isFinite(n) && n > 0 ? n : DEFAULT_TIMEOUT_MS;
  }

  /** True when the password is in the breach list. False when it is not, the check is off, or the service failed. */
  async isBreached(password: string): Promise<boolean> {
    if (!this.isEnabled()) return false;
    const hash = createHash("sha1").update(password, "utf8").digest("hex").toUpperCase();
    const prefix = hash.slice(0, 5);
    const suffix = hash.slice(5);
    try {
      const body = await this.range.fetchRange(prefix, this.timeoutMs());
      for (const line of body.split(/\r?\n/)) {
        const [candidate, count] = line.trim().split(":");
        // Padding rows have a count of 0 and are not real entries.
        if (candidate?.toUpperCase() === suffix && Number(count ?? "1") > 0) return true;
      }
      return false;
    } catch (err) {
      this.logger.warn(
        `Breached-password check skipped (${err instanceof Error ? err.name : "error"}): service unreachable, accepting the password (fail open)`,
      );
      return false;
    }
  }

  /** Throws a field error (HTTP 400, VALIDATION_FAILED, `fields[path]`) when the new password is a known breached one. */
  async assertNotBreached(password: string, field: string): Promise<void> {
    if (!(await this.isBreached(password))) return;
    throw new ZodValidationException(new ZodError([{ code: "custom", path: [field], message: PASSWORD_BREACHED_MESSAGE }]));
  }
}
