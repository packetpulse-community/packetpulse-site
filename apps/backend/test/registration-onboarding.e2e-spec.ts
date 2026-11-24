import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import cookieParser from "cookie-parser";
import { createHash } from "node:crypto";
import request from "supertest";
import type Redis from "ioredis";
import { AppModule } from "../src/app.module";
import { PrismaService } from "../src/prisma/prisma.service";
import { REDIS_CLIENT } from "../src/common/redis/redis.constants";
import { EmailQueueService } from "../src/modules/notifications";
import { EmailCodeService } from "../src/modules/identity/application/services/email-code.service";
import { EmailVerificationService } from "../src/modules/identity/application/services/email-verification.service";
import { FeatureFlagsService } from "../src/modules/feature-flags/feature-flags.service";
import { TokenService } from "../src/modules/identity/application/services/token.service";
import { toPublicUser, userWithRolesInclude } from "../src/modules/identity";
import { applyFieldPolicy } from "../src/common/field-policy";
import { acceptedConsents } from "./helpers/consents";

// TASK-022 / TASK-023: PRD-001 (email code), PRD-003 (required details), PRD-004 (18+),
// PRD-006 (WhatsApp), TEST-001, TEST-002, TEST-003. Real database and Redis. Emails are captured by
// replacing the queue senders, so a code is only ever read the way a member would read it.
//
// The auth-strict throttle allows 5 calls per route per app instance, so each describe builds its
// own app and stays inside that budget; lockout and concurrency are exercised on the service.

const PASSWORD = "Passw0rd!2345";
const PREFIX = "e2e-regon-";
const emailOf = (n: string) => `${PREFIX}${n}@example.com`;
const hashEmail = (email: string) => createHash("sha256").update(email.trim().toLowerCase()).digest("hex");

interface Ctx {
  app: INestApplication;
  prisma: PrismaService;
  redis: Redis;
  flags: FeatureFlagsService;
  codes: string[];
  links: string[];
  server: () => ReturnType<INestApplication["getHttpServer"]>;
}

async function boot(): Promise<Ctx> {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication();
  app.use(cookieParser());
  app.setGlobalPrefix("api");
  await app.init();
  const queue = app.get(EmailQueueService);
  const ctx = {
    app,
    prisma: app.get(PrismaService),
    redis: app.get<Redis>(REDIS_CLIENT),
    flags: app.get(FeatureFlagsService),
    codes: [] as string[],
    links: [] as string[],
    server: () => app.getHttpServer(),
  };
  jest.spyOn(queue, "sendEmailCode").mockImplementation(async (_to, code) => void ctx.codes.push(code) as never);
  jest.spyOn(queue, "sendApprovedVerificationEmail").mockImplementation(async (_to, token, code) => {
    ctx.links.push(token);
    if (code) ctx.codes.push(code);
    return undefined as never;
  });
  jest.spyOn(queue, "sendVerificationEmail").mockImplementation(async (_to, token, code) => {
    ctx.links.push(token);
    if (code) ctx.codes.push(code);
    return undefined as never;
  });
  jest.spyOn(queue, "sendWelcomeEmail").mockResolvedValue(undefined as never);
  return ctx;
}

async function clean(ctx: Ctx) {
  const emails = (await ctx.prisma.user.findMany({ where: { email: { startsWith: PREFIX } }, select: { email: true } })).map((u) => u.email);
  await ctx.prisma.user.deleteMany({ where: { email: { startsWith: PREFIX } } });
  const keys: string[] = [];
  for (const e of [...emails, ...Array.from({ length: 20 }, (_, i) => emailOf(String(i))), emailOf("unknown")]) {
    const h = hashEmail(e);
    keys.push(`emailcode:fail:${h}`, `emailcode:sends:${h}`, `emailcode:cooldown:${h}`);
  }
  await ctx.redis.del(...keys);
  await ctx.prisma.featureFlag.deleteMany({ where: { key: "onboarding.instant_access" } });
  ctx.flags.invalidate();
}

// Sends a registration and asserts the status (201 unless told otherwise), returning the response.
const register = async (ctx: Ctx, name: string, extra: Record<string, unknown> = {}, status = 201) =>
  request(ctx.server())
    .post("/api/auth/register")
    .send({
      firstName: "Reg",
      lastName: name,
      email: emailOf(name),
      password: PASSWORD,
      ageConfirmed: true,
      consents: await acceptedConsents(ctx.prisma),
      ...extra,
    })
    .expect(status);

jest.setTimeout(120_000);

describe("Registration: age confirmation and WhatsApp (TEST-001)", () => {
  let ctx: Ctx;
  beforeAll(async () => {
    ctx = await boot();
    await clean(ctx);
  });
  afterAll(async () => {
    await clean(ctx);
    await ctx.app.close();
  });

  it("refuses a sign-up without the 18+ confirmation, with an inline field error", async () => {
    const res = await register(ctx, "0", { ageConfirmed: undefined }, 400);
    expect(res.body.code).toBe("VALIDATION_FAILED");
    expect(res.body.fields.map((f: { path: string }) => f.path)).toContain("ageConfirmed");
    expect(await ctx.prisma.user.count({ where: { email: emailOf("0") } })).toBe(0);
  });

  it("rejects a malformed WhatsApp number and names the field", async () => {
    const res = await register(ctx, "1", { whatsappNumber: "12345" }, 400);
    expect(res.body.fields.map((f: { path: string }) => f.path)).toContain("whatsappNumber");
  });

  it("stores the confirmation as a timestamp and the number as E.164, defaulting to India", async () => {
    const res = await register(ctx, "2", { whatsappNumber: "98765 43210" });
    expect(res.body).toMatchObject({ isApproved: false, emailVerified: false, onboardingComplete: false, emailCodeSent: false });
    expect(res.body).not.toHaveProperty("dateOfBirth");
    const user = await ctx.prisma.user.findUniqueOrThrow({ where: { email: emailOf("2") } });
    expect(user.whatsappNumber).toBe("+919876543210");
    expect(user.ageConfirmedAt).not.toBeNull();
    expect(user.dateOfBirth).toBeNull(); // collected in onboarding, never at sign-up
  });

  it("treats a blank WhatsApp number as not given", async () => {
    await register(ctx, "3", { whatsappNumber: "  " });
    expect((await ctx.prisma.user.findUniqueOrThrow({ where: { email: emailOf("3") } })).whatsappNumber).toBeNull();
  });

  it("keeps today's approval gate: no email at sign-up, and a pending member cannot sign in (DEC-035 off)", async () => {
    expect(ctx.codes).toHaveLength(0);
    const res = await request(ctx.server()).post("/api/auth/login").send({ email: emailOf("2"), password: PASSWORD }).expect(403);
    expect(res.body.message).toMatch(/pending admin approval/);
  });
});

describe("Email code: approval path and security (TEST-002)", () => {
  let ctx: Ctx;
  beforeAll(async () => {
    ctx = await boot();
    await clean(ctx);
  });
  afterAll(async () => {
    await clean(ctx);
    await ctx.app.close();
  });

  const latest = () => ctx.codes[ctx.codes.length - 1]!;
  const wrongFor = (code: string) => (code === "000000" ? "111111" : "000000");
  const verify = (email: string, code: string) => request(ctx.server()).post("/api/auth/verify-email-code").send({ email, code });

  let userId: string;
  it("an admin approval sends one email carrying the 6-digit code and the old link; only a hash is stored", async () => {
    await register(ctx, "4");
    const user = await ctx.prisma.user.findUniqueOrThrow({ where: { email: emailOf("4") } });
    userId = user.id;
    await ctx.prisma.user.update({ where: { id: userId }, data: { isApproved: true } });
    await ctx.app.get(EmailVerificationService).send(userId, user.email, "approval"); // what AdminUsersService.setApproval calls
    expect(latest()).toMatch(/^\d{6}$/);
    expect(ctx.links).toHaveLength(1);
    const row = await ctx.prisma.emailVerificationCode.findFirstOrThrow({ where: { userId } });
    expect(row.codeHash).toMatch(/^[0-9a-f]{64}$/);
    expect(row.codeHash).not.toContain(latest());
    expect(row.expiresAt.getTime() - Date.now()).toBeLessThanOrEqual(10 * 60_000);
    expect(row.expiresAt.getTime() - Date.now()).toBeGreaterThan(9 * 60_000);
  });

  it("a wrong code and an unknown address give the same answer (enumeration-safe)", async () => {
    const wrong = await verify(emailOf("4"), wrongFor(latest())).expect(400);
    const unknown = await verify(emailOf("unknown"), "123456").expect(400);
    expect(unknown.body.message).toBe(wrong.body.message);
    expect(unknown.body.code).toBe(wrong.body.code);
  });

  it("an expired code is refused", async () => {
    await ctx.prisma.emailVerificationCode.updateMany({ where: { userId }, data: { expiresAt: new Date(Date.now() - 1000) } });
    await verify(emailOf("4"), latest()).expect(400);
    await ctx.prisma.emailVerificationCode.updateMany({ where: { userId }, data: { expiresAt: new Date(Date.now() + 5 * 60_000) } });
  });

  it("the right code verifies the address once; a replay is refused; approval is not changed", async () => {
    await verify(emailOf("4"), latest()).expect(200);
    const user = await ctx.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    expect(user.emailVerified).toBe(true);
    await verify(emailOf("4"), latest()).expect(400);
  });

  it("the 24 h link still verifies an address (existing flow)", async () => {
    await register(ctx, "5");
    const u = await ctx.prisma.user.update({ where: { email: emailOf("5") }, data: { isApproved: true } });
    await ctx.app.get(EmailVerificationService).send(u.id, u.email, "approval");
    const token = ctx.links[ctx.links.length - 1]!;
    await request(ctx.server()).post("/api/auth/verify-email").send({ token }).expect(200);
    expect((await ctx.prisma.user.findUniqueOrThrow({ where: { id: u.id } })).emailVerified).toBe(true);
    await request(ctx.server()).post("/api/auth/verify-email").send({ token }).expect(400); // single use
  });
});

describe("Email code: lockout, single use and resend limits (service level)", () => {
  let ctx: Ctx;
  let codes: EmailCodeService;
  beforeAll(async () => {
    ctx = await boot();
    await clean(ctx);
    codes = ctx.app.get(EmailCodeService);
  });
  afterAll(async () => {
    await clean(ctx);
    await ctx.app.close();
  });

  async function member(name: string) {
    await register(ctx, name);
    return ctx.prisma.user.findUniqueOrThrow({ where: { email: emailOf(name) } });
  }

  it("locks the address after 5 wrong codes, even for the right code, and the lock outlives a new code", async () => {
    const u = await member("6");
    const code = await codes.create(u.id);
    const wrong = code === "000000" ? "111111" : "000000";
    for (let i = 0; i < 5; i++) await expect(codes.consume(u.email, wrong)).rejects.toMatchObject({ status: 400 });
    await expect(codes.consume(u.email, code)).rejects.toMatchObject({ status: 429 });
    const fresh = await codes.create(u.id); // asking for a new code does not clear the lock
    await expect(codes.consume(u.email, fresh)).rejects.toMatchObject({ status: 429 });
    expect(await ctx.redis.ttl(`emailcode:fail:${hashEmail(u.email)}`)).toBeGreaterThan(0);
    expect(await ctx.prisma.user.findUniqueOrThrow({ where: { id: u.id } })).toMatchObject({ emailVerified: false });
  });

  it("locks unknown addresses the same way, so the lock reveals nothing", async () => {
    for (let i = 0; i < 5; i++) await expect(codes.consume(emailOf("unknown"), "123456")).rejects.toMatchObject({ status: 400 });
    await expect(codes.consume(emailOf("unknown"), "123456")).rejects.toMatchObject({ status: 429 });
  });

  it("is atomic: two parallel requests with the right code, exactly one succeeds", async () => {
    const u = await member("7");
    const code = await codes.create(u.id);
    const results = await Promise.allSettled([codes.consume(u.email, code), codes.consume(u.email, code)]);
    expect(results.map((r) => (r.status === "rejected" ? String(r.reason?.message) : r.status))).toContain("fulfilled");
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  });

  it("a new code retires the older one", async () => {
    const u = await member("8");
    const first = await codes.create(u.id);
    const second = await codes.create(u.id);
    await expect(codes.consume(u.email, first === second ? "999999" : first)).rejects.toMatchObject({ status: 400 });
    await expect(codes.consume(u.email, second)).resolves.toBe(u.id);
  });

  it("resend: cooldown applies to every address alike; unknown and ineligible accounts get the same silent success", async () => {
    const u = await member("9");
    await ctx.prisma.user.update({ where: { id: u.id }, data: { isApproved: true } });
    const before = ctx.codes.length;
    const ok = await request(ctx.server()).post("/api/auth/resend-email-code").send({ email: u.email }).expect(200);
    expect(ok.body).toEqual({ success: true });
    expect(ctx.codes.length).toBe(before + 1);
    const again = await request(ctx.server()).post("/api/auth/resend-email-code").send({ email: u.email }).expect(429);
    expect(again.body.code).toBe("RATE_LIMITED");
    expect(again.body.message).toMatch(/wait \d+ seconds/);
    // unknown address: same 200 first time, same 429 second time, no email
    const unknown1 = await request(ctx.server()).post("/api/auth/resend-email-code").send({ email: emailOf("unknown") }).expect(200);
    expect(unknown1.body).toEqual(ok.body);
    await request(ctx.server()).post("/api/auth/resend-email-code").send({ email: emailOf("unknown") }).expect(429);
    expect(ctx.codes.length).toBe(before + 1);
  });

  it("the hourly cap stops a flood to one address", async () => {
    await ctx.redis.set(`emailcode:sends:${hashEmail(emailOf("11"))}`, "5", "EX", 3600);
    await expect(codes.assertCanSend(emailOf("11"))).rejects.toMatchObject({ status: 429 });
  });
});

describe("Resend and the DEC-035 switch", () => {
  let ctx: Ctx;
  beforeAll(async () => {
    ctx = await boot();
    await clean(ctx);
  });
  afterAll(async () => {
    await clean(ctx);
    await ctx.app.close();
  });

  it("resend: a pending (unapproved) account is sent nothing while DEC-035 is off, and is once it is on", async () => {
    await register(ctx, "10");
    const u = await ctx.prisma.user.findUniqueOrThrow({ where: { email: emailOf("10") } });
    const before = ctx.codes.length;
    await request(ctx.server()).post("/api/auth/resend-email-code").send({ email: u.email }).expect(200);
    expect(ctx.codes.length).toBe(before);
    await ctx.redis.del(`emailcode:cooldown:${hashEmail(u.email)}`);
    await ctx.prisma.featureFlag.upsert({ where: { key: "onboarding.instant_access" }, update: { enabled: true }, create: { key: "onboarding.instant_access", enabled: true } });
    ctx.flags.invalidate();
    await request(ctx.server()).post("/api/auth/resend-email-code").send({ email: u.email }).expect(200);
    expect(ctx.codes.length).toBe(before + 1);
  });

});

describe("Instant access switch (DEC-035): one flag changes the path", () => {
  let ctx: Ctx;
  beforeAll(async () => {
    ctx = await boot();
    await clean(ctx);
    await ctx.prisma.featureFlag.upsert({ where: { key: "onboarding.instant_access" }, update: { enabled: true }, create: { key: "onboarding.instant_access", enabled: true } });
    ctx.flags.invalidate();
  });
  afterAll(async () => {
    await clean(ctx);
    await ctx.app.close();
  });

  it("registers, receives a code at once, verifies it, is approved and can sign in, then lands in onboarding", async () => {
    const res = await register(ctx, "12");
    expect(res.body.emailCodeSent).toBe(true);
    expect(ctx.codes).toHaveLength(1);
    // before verifying: told to verify, not to wait for an admin
    const blocked = await request(ctx.server()).post("/api/auth/login").send({ email: emailOf("12"), password: PASSWORD }).expect(403);
    expect(blocked.body.reason).toBe("EMAIL_NOT_VERIFIED");
    const code = ctx.codes[ctx.codes.length - 1]!;
    await request(ctx.server()).post("/api/auth/verify-email-code").send({ email: emailOf("12"), code }).expect(200);
    expect(await ctx.prisma.user.findUniqueOrThrow({ where: { email: emailOf("12") } })).toMatchObject({ emailVerified: true, isApproved: true });
    const agent = request.agent(ctx.server());
    const login = await agent.post("/api/auth/login").send({ email: emailOf("12"), password: PASSWORD }).expect(200);
    expect(login.body.user.onboardingComplete).toBe(false);
  });
});

// R1 / PRD-002, PRD-004, PRD-006, OPEN-20, TEST-001: the Join form's own rules, on a fresh app so the
// 5-per-route sign-up throttle of the describe above is not shared.
describe("Registration: Fresher or Experienced, date of birth and WhatsApp (TEST-001)", () => {
  let ctx: Ctx;
  beforeAll(async () => {
    ctx = await boot();
    await clean(ctx);
  });
  afterAll(async () => {
    await clean(ctx);
    await ctx.app.close();
  });
  const years = (n: number) => {
    const d = new Date();
    d.setUTCFullYear(d.getUTCFullYear() - n);
    return d.toISOString().slice(0, 10);
  };

  it("stores the Fresher or Experienced choice as the member's own (confirmed) choice", async () => {
    await register(ctx, "20", { candidateType: "fresher" });
    const user = await ctx.prisma.user.findUniqueOrThrow({ where: { email: emailOf("20") } });
    expect(user.candidateType).toBe("fresher");
    expect(user.candidateTypeConfirmedAt).not.toBeNull();
  });

  it("checks 18 or older from the date of birth: under 18 creates no account and stores nothing", async () => {
    const res = await register(ctx, "22", { dateOfBirth: years(17) }, 400);
    expect(res.body.fields.map((f: { path: string }) => f.path)).toContain("dateOfBirth");
    expect(JSON.stringify(res.body)).toMatch(/18 or older/);
    expect(await ctx.prisma.user.count({ where: { email: emailOf("22") } })).toBe(0);
    await register(ctx, "23", { dateOfBirth: years(18) });
    expect((await ctx.prisma.user.findUniqueOrThrow({ where: { email: emailOf("23") } })).dateOfBirth?.toISOString().slice(0, 10)).toBe(years(18));
  });

  it("accepts a 10-digit Indian mobile only: no international number yet (PRD-006)", async () => {
    const res = await register(ctx, "24", { whatsappNumber: "+44 7911 123456" }, 400);
    expect(res.body.fields.map((f: { path: string }) => f.path)).toContain("whatsappNumber");
    expect(JSON.stringify(res.body)).toMatch(/10-digit Indian mobile/);
  });
});

describe("Onboarding (TASK-023, TEST-003)", () => {
  let ctx: Ctx;
  let agent: ReturnType<typeof request.agent>;
  let skillId: string;
  let other: ReturnType<typeof request.agent>;

  beforeAll(async () => {
    ctx = await boot();
    await clean(ctx);
    const signIn = async (name: string) => {
      await register(ctx, name);
      await ctx.prisma.user.update({ where: { email: emailOf(name) }, data: { isApproved: true, emailVerified: true } });
      const a = request.agent(ctx.server());
      await a.post("/api/auth/login").send({ email: emailOf(name), password: PASSWORD }).expect(200);
      return a;
    };
    agent = await signIn("13");
    other = await signIn("14");
    skillId = (
      await ctx.prisma.skill.upsert({
        where: { nameKey: "e2e onboarding skill" },
        update: {},
        create: { name: "E2E Onboarding Skill", nameKey: "e2e onboarding skill", matchKey: "e2eonboardingskill", level: "major" },
      })
    ).id;
  });
  afterAll(async () => {
    await clean(ctx);
    await ctx.prisma.skill.deleteMany({ where: { nameKey: "e2e onboarding skill" } });
    await ctx.app.close();
  });

  const age = (years: number) => {
    const d = new Date();
    d.setUTCFullYear(d.getUTCFullYear() - years);
    return d.toISOString().slice(0, 10);
  };

  it("starts with everything required missing, in the order the flow asks, and applying is blocked", async () => {
    const res = await agent.get("/api/onboarding").expect(200);
    expect(res.body).toMatchObject({
      complete: false,
      nextStep: "choice",
      applyBlocked: true,
      candidateType: null,
      // PRD-003 for everyone; the name and the verified email are already in. The Experienced extras
      // are not listed until the member says they are Experienced.
      missing: ["candidateType", "dateOfBirth", "yearsOfExperience", "domain", "targetRole", "skills", "linkedin", "whatsapp"],
    });
  });

  it("refuses to complete and lists what is missing", async () => {
    const res = await agent.post("/api/onboarding/complete").expect(400);
    expect(res.body.message).toMatch(/Fresher or Experienced.*Date of birth.*Years of experience.*Domain.*role.*skill.*LinkedIn.*WhatsApp/i);
    expect(res.body.code).toBe("BAD_REQUEST");
  });

  it("rejects an unknown Fresher or Experienced value", async () => {
    await agent.put("/api/onboarding").send({ candidateType: "manager" }).expect(400);
  });

  it("rejects an under-18 date of birth with a field error and stores nothing (PRD-004, OPEN-20)", async () => {
    const res = await agent.put("/api/onboarding").send({ dateOfBirth: age(17) }).expect(400);
    expect(res.body.fields[0]).toMatchObject({ path: "dateOfBirth" });
    expect(res.body.fields[0].message).toMatch(/18/);
    expect((await agent.get("/api/onboarding").expect(200)).body.values.dateOfBirth).toBeNull();
    await agent.put("/api/onboarding").send({ dateOfBirth: "2999-01-01" }).expect(400);
    await agent.put("/api/onboarding").send({ dateOfBirth: "not-a-date" }).expect(400);
    // exactly 18 today is allowed
    await agent.put("/api/onboarding").send({ dateOfBirth: age(18) }).expect(200);
  });

  it("LinkedIn must match linkedin.com/in/name (PRD-005) and is stored in one shape", async () => {
    for (const bad of ["linkedin.com/pub/asha", "https://example.com/in/asha-test", "linkedin.com/in/ab", "linkedin.com/in/", "asha-test", "https://linkedin.com.evil.test/in/asha-test", "https://www.linkedin.com/company/acme"]) {
      const res = await agent.put("/api/onboarding").send({ linkedin: bad }).expect(400);
      expect(res.body.fields[0]).toMatchObject({ path: "linkedin" });
    }
    for (const good of ["https://www.linkedin.com/in/asha-test", "linkedin.com/in/asha-test/", "http://in.linkedin.com/in/asha-test?trk=x"]) {
      const res = await agent.put("/api/onboarding").send({ linkedin: good }).expect(200);
      expect(res.body.values.linkedin).toBe("https://www.linkedin.com/in/asha-test");
    }
    expect((await ctx.prisma.userSocialLinks.findFirstOrThrow({ where: { user: { email: emailOf("13") } } })).linkedin).toBe("https://www.linkedin.com/in/asha-test");
    const cleared = await agent.put("/api/onboarding").send({ linkedin: "" }).expect(200);
    expect(cleared.body.missing).toContain("linkedin");
    await agent.put("/api/onboarding").send({ linkedin: "linkedin.com/in/asha-test" }).expect(200);
  });

  it("WhatsApp is required and must be a 10-digit Indian mobile (PRD-003, PRD-006); it is stored as E.164", async () => {
    const set = await agent.put("/api/onboarding").send({ whatsappNumber: "09876543210" }).expect(200);
    expect(set.body.values.whatsappNumber).toBe("+919876543210");
    for (const bad of ["abc", "12345", "5876543210", "+44 7911 123456", "98765 4321"]) await agent.put("/api/onboarding").send({ whatsappNumber: bad }).expect(400);
    const cleared = await agent.put("/api/onboarding").send({ whatsappNumber: "" }).expect(200);
    expect(cleared.body.values.whatsappNumber).toBeNull();
    expect(cleared.body.missing).toContain("whatsapp");
    await agent.put("/api/onboarding").send({ whatsappNumber: "98765 43210" }).expect(200);
  });

  it("years of experience, domain and the optional goals follow their rules", async () => {
    for (const bad of [{ yearsOfExperience: "" }, { yearsOfExperience: -1 }, { yearsOfExperience: 61 }, { yearsOfExperience: 2.5 }, { domain: "astrology" }]) {
      await agent.put("/api/onboarding").send(bad).expect(400);
    }
    const res = await agent.put("/api/onboarding").send({ yearsOfExperience: 0, domain: "networking", targetRole: "Network Engineer" }).expect(200);
    expect(res.body.values).toMatchObject({ yearsOfExperience: 0, domain: "networking", targetRole: "Network Engineer" });
    // "Other" needs the member's own words
    const other = await agent.put("/api/onboarding").send({ domain: "other" }).expect(200);
    expect(other.body.missing).toContain("domain");
    expect((await agent.put("/api/onboarding").send({ domainOther: "Satellite broadcasting" }).expect(200)).body.missing).not.toContain("domain");
    await agent.put("/api/onboarding").send({ domain: "networking" }).expect(200);
    // goals are not required: saving none is fine, a blank clears
    expect((await agent.get("/api/onboarding")).body.missing).not.toContain("careerGoals");
    expect((await agent.put("/api/onboarding").send({ careerGoals: "Get my first NOC role and earn CCNA" }).expect(200)).body.values.careerGoals).toMatch(/NOC/);
    expect((await agent.put("/api/onboarding").send({ careerGoals: "" }).expect(200)).body.values.careerGoals).toBeNull();
  });

  it("a Fresher needs no company, CTC or notice period; an Experienced member does (PRD-002, PRD-003)", async () => {
    const fresher = await agent.put("/api/onboarding").send({ candidateType: "fresher" }).expect(200);
    expect(fresher.body.candidateType).toBe("fresher");
    expect(fresher.body.missing).toEqual(["skills"]);
    const exp = await agent.put("/api/onboarding").send({ candidateType: "experienced" }).expect(200);
    expect(exp.body.missing).toEqual(["currentCompany", "currentCtc", "noticePeriod", "skills"]);
    for (const bad of [{ currentCtc: -1 }, { currentCtc: 100_000_001 }, { currentCtc: 12.5 }, { currentCtc: "" }, { noticePeriodDays: -5 }, { noticePeriodDays: 366 }, { currentCompany: "x" }]) {
      await agent.put("/api/onboarding").send(bad).expect(400);
    }
    const saved = await agent.put("/api/onboarding").send({ currentCompany: "Example Networks", currentCtc: 1200000, noticePeriodDays: 60 }).expect(200);
    expect(saved.body.values).toMatchObject({ currentCompany: "Example Networks", currentCtc: 1200000, noticePeriodDays: 60 });
    expect(saved.body.missing).toEqual(["skills"]);
  });

  it("counts skills picked through the existing skill picker, then completes (WF-001)", async () => {
    await agent.put("/api/skills/mine").send({ skills: [{ skillId, visibility: "members" }] }).expect(200);
    const status = (await agent.get("/api/onboarding").expect(200)).body;
    expect(status.missing).toEqual([]);
    expect(status.applyBlocked).toBe(false);
    expect(status.nextStep).toBe("resume");
    const done = await agent.post("/api/onboarding/complete").expect(200);
    expect(done.body).toMatchObject({ complete: true, nextStep: null, applyBlocked: false });
    expect((await agent.get("/api/auth/me").expect(200)).body.onboardingComplete).toBe(true);
  });

  it("shows completeness and recruiter readiness separately, and never promises a hire (PRD-008)", async () => {
    const res = await agent.get("/api/onboarding/summary").expect(200);
    expect(res.body.applyBlocked).toBe(false);
    // Experienced: 11 required items it supplies + goals, bio, resume = 14; all 11 required are done.
    expect(res.body.completeness).toMatchObject({ percent: 79, done: 11, total: 14 });
    expect(res.body.completeness.items.filter((i: { required: boolean }) => !i.required).map((i: { key: string }) => i.key)).toEqual(["careerGoals", "bio", "resume"]);
    // Readiness is a different object: no resume has been reviewed, so the member is not ready yet.
    expect(res.body.readiness.ready).toBe(false);
    expect(res.body.readiness.criteria.map((c: { key: string; done: boolean }) => [c.key, c.done])).toEqual([
      ["requiredDetails", true],
      ["resumeReviewed", false],
      ["skill", true],
    ]);
    expect(res.body.readiness.disclaimer).toMatch(/not a promise or a guarantee of a job/);
    expect(res.body.completeness).not.toHaveProperty("ready");
  });

  it("keeps date of birth, compensation and contact details private (SEC-02, PRD-009)", async () => {
    const me = await agent.get("/api/auth/me").expect(200);
    const mine = JSON.stringify([me.body, (await agent.get("/api/users/profile").expect(200)).body]);
    for (const secret of [age(18), "1200000"]) expect(mine).not.toContain(secret);
    const seen = JSON.stringify((await other.get(`/api/members/${me.body.id as string}`).expect(200)).body);
    for (const secret of [age(18), "1200000", "currentCtc", "noticePeriodDays", "dateOfBirth", "+919876543210"]) expect(seen).not.toContain(secret);
    // another member's onboarding is not reachable: the route has no id, it is always the caller's
    const theirs = (await other.get("/api/onboarding").expect(200)).body;
    expect(theirs.values).toMatchObject({ dateOfBirth: null, currentCtc: null, noticePeriodDays: null });
  });

  it("the field policy holds compensation back from everyone but the owner and staff", () => {
    const row = { id: "u1", currentCtc: 1200000, noticePeriodDays: 60 };
    const keep = (viewer: { userId?: string; roles: string[] }) => Object.keys(applyFieldPolicy(row, viewer));
    expect(keep({ userId: "u1", roles: ["member"] })).toEqual(expect.arrayContaining(["currentCtc", "noticePeriodDays"]));
    expect(keep({ userId: "a", roles: ["admin"] })).toEqual(expect.arrayContaining(["currentCtc", "noticePeriodDays"]));
    for (const roles of [["member"], ["recruiter"], ["company"], []]) {
      expect(keep({ userId: "x", roles })).not.toContain("currentCtc");
      expect(keep({ userId: "x", roles })).not.toContain("noticePeriodDays");
    }
  });
});

// R1: existing members hold a 1.x level. The migration proposed Fresher or Experienced; nobody is
// forced into onboarding, and the member confirms the proposal once.
describe("Existing members (R1, owner decision of 22 Nov 2026)", () => {
  let ctx: Ctx;
  const tokens: Record<string, string> = {};
  beforeAll(async () => {
    ctx = await boot();
    await clean(ctx);
    for (const [name, level] of [["30", "student"], ["31", "senior"]] as const) {
      const user = await ctx.prisma.user.create({
        data: {
          firstName: "Old",
          lastName: name,
          email: emailOf(name),
          isApproved: true,
          emailVerified: true,
          professionalExperience: level,
          // what the migration does: a proposal, never confirmed
          candidateType: level === "student" ? "fresher" : "experienced",
          onboardingCompletedAt: new Date(),
          roles: { create: [{ role: { connect: { name: "member" } } }] },
        },
        include: userWithRolesInclude,
      });
      tokens[name] = ctx.app.get(TokenService).signAccessToken(toPublicUser(user));
    }
  });
  afterAll(async () => {
    await clean(ctx);
    await ctx.app.close();
  });
  const as = (n: string) => ({ Cookie: `accessToken=${tokens[n]}` });
  const get = (n: string, path: string) => request(ctx.server()).get(`/api${path}`).set(as(n));

  it("is not forced into onboarding, but sees what is missing and cannot apply yet", async () => {
    const me = (await get("30", "/auth/me").expect(200)).body;
    expect(me.onboardingComplete).toBe(true);
    const status = (await get("30", "/onboarding").expect(200)).body;
    expect(status).toMatchObject({ complete: true, nextStep: null, applyBlocked: true, candidateType: "fresher", candidateTypeNeedsConfirmation: true });
    // The proposal is not the member's choice yet, so the choice is the first thing listed.
    expect(status.missing).toEqual(["candidateType", "dateOfBirth", "yearsOfExperience", "domain", "targetRole", "skills", "linkedin", "whatsapp"]);
  });

  it("maps senior to a proposed Experienced and lists the extra fields once confirmed", async () => {
    const before = (await get("31", "/onboarding/summary").expect(200)).body;
    expect(before).toMatchObject({ candidateType: "experienced", candidateTypeNeedsConfirmation: true, applyBlocked: true });
    const confirmed = await request(ctx.server()).put("/api/onboarding").set(as("31")).send({ candidateType: "experienced" }).expect(200);
    expect(confirmed.body.candidateTypeNeedsConfirmation).toBe(false);
    expect(confirmed.body.missing).toEqual(["dateOfBirth", "yearsOfExperience", "domain", "targetRole", "currentCompany", "currentCtc", "noticePeriod", "skills", "linkedin", "whatsapp"]);
    expect((await ctx.prisma.user.findUniqueOrThrow({ where: { email: emailOf("31") } })).candidateTypeConfirmedAt).not.toBeNull();
  });

  it("can change the proposal to the other value, and complete never errors for an already complete member", async () => {
    const changed = await request(ctx.server()).put("/api/onboarding").set(as("30")).send({ candidateType: "experienced" }).expect(200);
    expect(changed.body).toMatchObject({ candidateType: "experienced", candidateTypeNeedsConfirmation: false });
    await request(ctx.server()).post("/api/onboarding/complete").set(as("30")).expect(200);
  });
});
