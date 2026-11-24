import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import cookieParser from "cookie-parser";
import request from "supertest";
import { AppModule } from "../src/app.module";
import { PrismaService } from "../src/prisma/prisma.service";
import { acceptedConsents } from "./helpers/consents";

// Regression coverage for the specific bugs found in the old Express/Mongoose backend
// during the migration audit (plan §3) — these are the "non-negotiable gates" before
// Phase 2 starts (implementation plan, Phase 1 step 4/8).
describe("Auth e2e (identity module regressions)", () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const testEmail = "e2e-regression@example.com";

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    app.setGlobalPrefix("api");
    await app.init();
    prisma = app.get(PrismaService);
    await prisma.user.deleteMany({ where: { email: testEmail } });
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: testEmail } });
    await app.close();
  });

  it("registers a new member as unapproved and unverified", async () => {
    const res = await request(app.getHttpServer())
      .post("/api/auth/register")
      .send({ firstName: "E2E", lastName: "Regression", email: testEmail, password: "Passw0rd!2345", ageConfirmed: true, consents: await acceptedConsents(prisma) })
      .expect(201);

    expect(res.body.isApproved).toBe(false);
    expect(res.body.emailVerified).toBe(false);
    expect(res.body.roles).toEqual(["member"]);

    // No verification email at signup — the first link is sent on admin approval.
    const user = await prisma.user.findUniqueOrThrow({ where: { email: testEmail } });
    expect(await prisma.emailVerification.count({ where: { userId: user.id } })).toBe(0);
  });

  it("does not rehash the password on an unrelated profile update (old bug regression)", async () => {
    // Approve + verify directly via Prisma to isolate this test from the admin
    // module (not built until Phase 4) and the email-verification token flow
    // (covered separately) — this test is specifically about the hashing bug.
    const before = await prisma.user.findUniqueOrThrow({ where: { email: testEmail } });
    await prisma.user.update({
      where: { email: testEmail },
      data: { isApproved: true, emailVerified: true },
    });

    const agent = request.agent(app.getHttpServer());
    await agent.post("/api/auth/login").send({ email: testEmail, password: "Passw0rd!2345" }).expect(200);

    await agent.put("/api/users/profile").send({ bio: "updated via e2e test" }).expect(200);

    const after = await prisma.user.findUniqueOrThrow({ where: { email: testEmail } });
    // The old Mongoose pre-save hook re-hashed the password on every save because it
    // was missing a `return` before the early `next()` — this assertion is exactly
    // the case that bug would have broken.
    expect(after.passwordHash).toBe(before.passwordHash);
    expect(after.bio).toBe("updated via e2e test");
  });

  it("rejects login with an incorrect password", async () => {
    await request(app.getHttpServer())
      .post("/api/auth/login")
      .send({ email: testEmail, password: "WrongPassword!1" })
      .expect(401);
  });

  it("blocks a session whose account loses approval via ApprovedGuard", async () => {
    const unapprovedEmail = "e2e-unapproved@example.com";
    await prisma.user.deleteMany({ where: { email: unapprovedEmail } });

    await request(app.getHttpServer())
      .post("/api/auth/register")
      .send({ firstName: "Un", lastName: "Approved", email: unapprovedEmail, password: "Passw0rd!2345", ageConfirmed: true, consents: await acceptedConsents(prisma) })
      .expect(201);
    await prisma.user.update({ where: { email: unapprovedEmail }, data: { isApproved: true, emailVerified: true } });

    const agent = request.agent(app.getHttpServer());
    await agent.post("/api/auth/login").send({ email: unapprovedEmail, password: "Passw0rd!2345" }).expect(200);
    await agent.get("/api/users/profile").expect(200);

    // Login now rejects pending accounts outright, so an existing session revoked
    // mid-flight is the case ApprovedGuard still has to catch.
    await prisma.user.update({ where: { email: unapprovedEmail }, data: { isApproved: false } });
    await agent.get("/api/users/profile").expect(403);

    await prisma.user.deleteMany({ where: { email: unapprovedEmail } });
  });

  it("rotates the refresh token and revokes the whole family on reuse", async () => {
    const loginRes = await request(app.getHttpServer())
      .post("/api/auth/login")
      .send({ email: testEmail, password: "Passw0rd!2345" })
      .expect(200);

    const setCookies = loginRes.headers["set-cookie"] as unknown as string[];
    const originalRefreshCookie = setCookies.find((c) => c.startsWith("refreshToken="))?.split(";")[0];
    expect(originalRefreshCookie).toBeDefined();

    // First refresh succeeds and rotates to a new token.
    const refreshRes = await request(app.getHttpServer())
      .post("/api/auth/refresh")
      .set("Cookie", originalRefreshCookie!)
      .expect(200);

    const rotatedCookies = refreshRes.headers["set-cookie"] as unknown as string[];
    const rotatedRefreshCookie = rotatedCookies.find((c) => c.startsWith("refreshToken="))?.split(";")[0];
    expect(rotatedRefreshCookie).toBeDefined();
    expect(rotatedRefreshCookie).not.toBe(originalRefreshCookie);

    // Replaying the pre-rotation refresh token must fail and revoke the family —
    // this is the replay-attack defense the old app's bare re-signed JWT lacked.
    await request(app.getHttpServer())
      .post("/api/auth/refresh")
      .set("Cookie", originalRefreshCookie!)
      .expect(401);

    // The just-rotated token (now part of a family revoked by the reuse above)
    // must also be rejected.
    await request(app.getHttpServer())
      .post("/api/auth/refresh")
      .set("Cookie", rotatedRefreshCookie!)
      .expect(401);
  });
});

// Separate app instance (and so a fresh in-memory throttler) — the suite above
// already spends most of the login route's 5-per-15-min auth-strict budget.
describe("Auth e2e (approval-gated email verification)", () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    app.setGlobalPrefix("api");
    await app.init();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await app.close();
  });

  it("rejects login for a pending account without sending a verification email", async () => {
    const pendingEmail = "e2e-pending@example.com";
    await prisma.user.deleteMany({ where: { email: pendingEmail } });
    await request(app.getHttpServer())
      .post("/api/auth/register")
      .send({ firstName: "Pend", lastName: "Ing", email: pendingEmail, password: "Passw0rd!2345", ageConfirmed: true, consents: await acceptedConsents(prisma) })
      .expect(201);

    const res = await request(app.getHttpServer())
      .post("/api/auth/login")
      .send({ email: pendingEmail, password: "Passw0rd!2345" })
      .expect(403);
    expect(res.body.message).toMatch(/pending admin approval/);

    const user = await prisma.user.findUniqueOrThrow({ where: { email: pendingEmail } });
    expect(await prisma.emailVerification.count({ where: { userId: user.id } })).toBe(0);
    await prisma.user.deleteMany({ where: { email: pendingEmail } });
  });

  it("rejects login for an approved-but-unverified account and re-sends the link", async () => {
    const unverifiedEmail = "e2e-unverified@example.com";
    await prisma.user.deleteMany({ where: { email: unverifiedEmail } });
    await request(app.getHttpServer())
      .post("/api/auth/register")
      .send({ firstName: "Un", lastName: "Verified", email: unverifiedEmail, password: "Passw0rd!2345", ageConfirmed: true, consents: await acceptedConsents(prisma) })
      .expect(201);
    const user = await prisma.user.update({ where: { email: unverifiedEmail }, data: { isApproved: true } });

    const res = await request(app.getHttpServer())
      .post("/api/auth/login")
      .send({ email: unverifiedEmail, password: "Passw0rd!2345" })
      .expect(403);
    expect(res.body.message).toMatch(/verify your email/);
    expect(await prisma.emailVerification.count({ where: { userId: user.id } })).toBe(1);

    await prisma.user.deleteMany({ where: { email: unverifiedEmail } });
  });
});
