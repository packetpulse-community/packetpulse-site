import { INestApplication, Logger } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import cookieParser from "cookie-parser";
import { createHash } from "node:crypto";
import * as bcrypt from "bcrypt";
import request from "supertest";
import { AppModule } from "../src/app.module";
import { PrismaService } from "../src/prisma/prisma.service";
import { BreachRangeClient } from "../src/modules/identity/application/services/password-policy.service";
import { TokenService } from "../src/modules/identity/application/services/token.service";
import { acceptedConsents } from "./helpers/consents";

// OPEN-13 / Document 1 section 10.9 (approved 22 Nov 2026): "At least 12 characters, checked against known
// breached passwords, no complexity rules and no forced rotation". TEST-001 covers registration validation.
// The breach service is replaced by a fake: nothing here calls the real one.
const BREACHED = "correct horse battery staple"; // 28 characters, no uppercase, no digit, no symbol
const sha1 = (v: string) => createHash("sha1").update(v, "utf8").digest("hex").toUpperCase();

class FakeRange {
  down = false;
  prefixes: string[] = [];
  async fetchRange(prefix: string): Promise<string> {
    this.prefixes.push(prefix);
    if (this.down) throw new Error("connect ECONNREFUSED");
    const hash = sha1(BREACHED);
    // A real answer: the matching suffix, a padding row (count 0) and an unrelated one.
    return [`${hash.slice(5)}:9001`, "0000000000000000000000000000000000A:0", "1111111111111111111111111111111111B:3"].join("\r\n");
  }
}

describe("Password policy e2e (OPEN-13, TEST-001)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const fake = new FakeRange();
  const consents: { purpose: string; policyVersion: number }[] = [];
  const stamp = Date.now();
  const emails = {
    twelve: `pp-twelve-${stamp}@example.com`,
    eleven: `pp-eleven-${stamp}@example.com`,
    long: `pp-long-${stamp}@example.com`,
    breached: `pp-breached-${stamp}@example.com`,
    down: `pp-down-${stamp}@example.com`,
    legacy: `pp-legacy-${stamp}@example.com`,
    reset: `pp-reset-${stamp}@example.com`,
  };
  const server = () => app.getHttpServer();
  // Each call comes from its own address, so the per-IP sign-up limit does not interfere with these tests.
  let hop = 0;
  const register = (email: string, password: string) =>
    request(server()).post("/api/auth/register").set("X-Forwarded-For", `10.77.${(stamp % 200) + 1}.${++hop}`).send({ firstName: "Pol", lastName: "Icy", email, password, ageConfirmed: true, consents });

  beforeAll(async () => {
    process.env.PASSWORD_BREACH_CHECK = "on";
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).overrideProvider(BreachRangeClient).useValue(fake).compile();
    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    app.getHttpAdapter().getInstance().set("trust proxy", true);
    app.setGlobalPrefix("api");
    await app.init();
    prisma = app.get(PrismaService);
    consents.push(...(await acceptedConsents(prisma)));
  });

  afterAll(async () => {
    delete process.env.PASSWORD_BREACH_CHECK;
    await prisma.user.deleteMany({ where: { email: { in: Object.values(emails) } } });
    await app.close();
  });

  describe("length and composition", () => {
    it("rejects 11 characters with a message that says what to do", async () => {
      const res = await register(emails.eleven, "abcdefghijk").expect(400);
      expect(res.body.fields).toEqual([{ path: "password", message: "Password is too short. Use at least 12 characters." }]);
    });

    it("accepts exactly 12 characters with no uppercase, number or symbol", async () => {
      await register(emails.twelve, "abcdefghijkl").expect(201);
    });

    it("accepts a 72-byte password and rejects 73 bytes (bcrypt reads 72), without cutting it", async () => {
      await register(emails.long, "a".repeat(72)).expect(201);
      const res = await register(`x-${emails.long}`, "a".repeat(73)).expect(400);
      expect(res.body.fields[0].path).toBe("password");
      expect(res.body.fields[0].message).toMatch(/at most 72 bytes/);
      // 24 Hindi letters are 24 characters but 72 bytes; 25 would be 75 bytes.
      await register(`h-${emails.long}`, "अ".repeat(24)).expect(201);
      await register(`h2-${emails.long}`, "अ".repeat(25)).expect(400);
      await prisma.user.deleteMany({ where: { email: { in: [`h-${emails.long}`] } } });
    });

    it("the whole 72 bytes count: the account signs in with the full password, not a cut one", async () => {
      await prisma.user.update({ where: { email: emails.long }, data: { isApproved: true, emailVerified: true } });
      await request(server()).post("/api/auth/login").send({ email: emails.long, password: "a".repeat(72) }).expect(200);
      await request(server()).post("/api/auth/login").send({ email: emails.long, password: "a".repeat(71) }).expect(401);
    });
  });

  describe("known breached passwords (range method)", () => {
    it("refuses a breached password, naming the field and sending only 5 hash characters", async () => {
      fake.prefixes.length = 0;
      const res = await register(emails.breached, BREACHED).expect(400);
      expect(res.body.code).toBe("VALIDATION_FAILED");
      expect(res.body.fields).toEqual([{ path: "password", message: expect.stringContaining("appeared in a data breach") }]);
      expect(fake.prefixes).toEqual([sha1(BREACHED).slice(0, 5)]);
      expect(fake.prefixes[0]).toHaveLength(5);
      expect(await prisma.user.findUnique({ where: { email: emails.breached } })).toBeNull();
    });

    it("does not treat a padding row (count 0) or another hash as a match", async () => {
      await register(emails.down.replace("down", "other"), "an unrelated long passphrase").expect(201);
      await prisma.user.deleteMany({ where: { email: emails.down.replace("down", "other") } });
    });

    it("fails OPEN with a log line when the service is unreachable", async () => {
      fake.down = true;
      const warn = jest.spyOn(Logger.prototype, "warn").mockImplementation(() => undefined);
      try {
        await register(emails.down, BREACHED).expect(201);
        expect(warn).toHaveBeenCalledWith(expect.stringContaining("Breached-password check skipped"));
        // The log never contains the password.
        expect(JSON.stringify(warn.mock.calls)).not.toContain(BREACHED);
      } finally {
        warn.mockRestore();
        fake.down = false;
      }
    });

    it("change password refuses a breached new password and accepts another", async () => {
      await prisma.user.update({ where: { email: emails.twelve }, data: { isApproved: true, emailVerified: true } });
      const agent = request.agent(server());
      await agent.post("/api/auth/login").send({ email: emails.twelve, password: "abcdefghijkl" }).expect(200);
      const bad = await agent.put("/api/users/profile/password").send({ currentPassword: "abcdefghijkl", newPassword: BREACHED }).expect(400);
      expect(bad.body.fields[0]).toMatchObject({ path: "newPassword" });
      const short = await agent.put("/api/users/profile/password").send({ currentPassword: "abcdefghijkl", newPassword: "short-one-1" }).expect(400);
      expect(short.body.fields[0].message).toMatch(/at least 12 characters/);
      await agent.put("/api/users/profile/password").send({ currentPassword: "abcdefghijkl", newPassword: "another fine phrase" }).expect(200);
    });

    it("reset password refuses a breached one WITHOUT using up the reset session", async () => {
      const tokens = app.get(TokenService);
      const user = await prisma.user.create({
        data: { firstName: "Re", lastName: "Set", email: emails.reset, passwordHash: await bcrypt.hash("OldPassw0rd!1", 4), isApproved: true, emailVerified: true },
      });
      const otp = tokens.generateOtp();
      await prisma.passwordReset.create({ data: { userId: user.id, otpHash: otp.hash, expiresAt: new Date(Date.now() + 600_000) } });
      const verified = await request(server()).post("/api/auth/verifyotp").send({ email: emails.reset, otp: otp.plain }).expect(200);
      const tempToken: string = verified.body.tempToken;
      const bad = await request(server()).post("/api/auth/resetpassword").send({ tempToken, password: BREACHED }).expect(400);
      expect(bad.body.fields[0]).toMatchObject({ path: "password" });
      await request(server()).post("/api/auth/resetpassword").send({ tempToken, password: "short" }).expect(400);
      // The same session still works with an acceptable password.
      await request(server()).post("/api/auth/resetpassword").send({ tempToken, password: "lowercase only phrase" }).expect(200);
      await request(server()).post("/api/auth/login").send({ email: emails.reset, password: "lowercase only phrase" }).expect(200);
    });
  });

  describe("early check (POST /auth/password-check)", () => {
    it("says breached or not, without an account, and sends only the 5-character prefix", async () => {
      fake.prefixes.length = 0;
      const hit = await request(server()).post("/api/auth/password-check").send({ password: BREACHED }).expect(200);
      expect(hit.body).toEqual({ breached: true });
      const miss = await request(server()).post("/api/auth/password-check").send({ password: "a fresh unusual phrase" }).expect(200);
      expect(miss.body).toEqual({ breached: false });
      expect(fake.prefixes.every((p) => p.length === 5)).toBe(true);
    });

    it("answers breached: false (fail open) when the service is down, and refuses an empty body", async () => {
      fake.down = true;
      const warn = jest.spyOn(Logger.prototype, "warn").mockImplementation(() => undefined);
      try {
        const res = await request(server()).post("/api/auth/password-check").send({ password: BREACHED }).expect(200);
        expect(res.body).toEqual({ breached: false });
      } finally {
        warn.mockRestore();
        fake.down = false;
      }
      await request(server()).post("/api/auth/password-check").send({}).expect(400);
    });
  });

  describe("existing members", () => {
    it("a member whose old 8-character password is breached still signs in (no check at login, no forced change)", async () => {
      await prisma.user.create({
        data: { firstName: "Old", lastName: "Timer", email: emails.legacy, passwordHash: await bcrypt.hash("Old1!pw", 4), isApproved: true, emailVerified: true },
      });
      fake.prefixes.length = 0;
      const res = await request(server()).post("/api/auth/login").send({ email: emails.legacy, password: "Old1!pw" }).expect(200);
      expect(res.body).not.toHaveProperty("mustChangePassword");
      expect(fake.prefixes).toEqual([]); // the breach service was not asked at sign-in
    });

    it("no password expiry exists: an old password hash row has no expiry column", async () => {
      const cols = await prisma.$queryRaw<{ column_name: string }[]>`select column_name from information_schema.columns where table_name = 'users' and column_name ilike '%password%'`;
      expect(cols.map((c) => c.column_name)).toEqual(["password_hash"]);
    });
  });
});

describe("PasswordPolicyService and BreachRangeClient (fetch mocked)", () => {
  it("asks the real client only for the 5-character range URL, never the password or full hash", async () => {
    const calls: { url: string; init: RequestInit }[] = [];
    const real = global.fetch;
    global.fetch = (async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      return new Response(`${sha1("hunter2hunter2").slice(5)}:12\r\n`, { status: 200 });
    }) as typeof fetch;
    try {
      const { PasswordPolicyService } = await import("../src/modules/identity/application/services/password-policy.service");
      const config = { get: (k: string) => ({ PASSWORD_BREACH_CHECK: "on", NODE_ENV: "test" })[k] } as never;
      const service = new PasswordPolicyService(config, new BreachRangeClient());
      expect(await service.isBreached("hunter2hunter2")).toBe(true);
      expect(calls).toHaveLength(1);
      expect(calls[0]!.url).toBe(`https://api.pwnedpasswords.com/range/${sha1("hunter2hunter2").slice(0, 5)}`);
      expect(calls[0]!.url).not.toContain("hunter2");
      expect((calls[0]!.init.headers as Record<string, string>)["Add-Padding"]).toBe("true");
      expect(calls[0]!.init.signal).toBeDefined(); // short timeout
      // Off: nothing is sent.
      const off = new PasswordPolicyService({ get: (k: string) => ({ PASSWORD_BREACH_CHECK: "off" })[k] } as never, new BreachRangeClient());
      expect(await off.isBreached("hunter2hunter2")).toBe(false);
      expect(calls).toHaveLength(1);
      // Default (unset) is on outside tests and off under NODE_ENV=test.
      expect(new PasswordPolicyService({ get: (k: string) => ({ NODE_ENV: "production" })[k] } as never, new BreachRangeClient()).isEnabled()).toBe(true);
      expect(new PasswordPolicyService({ get: (k: string) => ({ NODE_ENV: "test" })[k] } as never, new BreachRangeClient()).isEnabled()).toBe(false);
    } finally {
      global.fetch = real;
    }
  });
});
