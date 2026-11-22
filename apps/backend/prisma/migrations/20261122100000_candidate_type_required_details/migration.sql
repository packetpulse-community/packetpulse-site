-- R1 / PRD-002, PRD-003, DEC-018, PRD-009: Fresher or Experienced, and the required details that
-- depend on it. Additive only: one new enum and nullable columns, so it cannot fail on, lock out or
-- change any existing member. Nothing is made required here; the server computes what is missing.

CREATE TYPE "CandidateType" AS ENUM ('fresher', 'experienced');

ALTER TABLE "users"
  ADD COLUMN "candidate_type" "CandidateType",
  ADD COLUMN "candidate_type_confirmed_at" TIMESTAMP(3),
  ADD COLUMN "years_of_experience" INTEGER,
  ADD COLUMN "domain" TEXT,
  ADD COLUMN "domain_other" TEXT,
  ADD COLUMN "current_company" TEXT,
  ADD COLUMN "current_ctc" INTEGER,
  ADD COLUMN "notice_period_days" INTEGER;

-- Owner decision (22 Nov 2026): an existing member's 1.x level maps student -> Fresher and
-- junior, mid, senior, lead -> Experienced. It is stored as a PROPOSED choice only
-- (candidate_type_confirmed_at stays NULL); the member sees a one-time confirmation. A member with
-- no 1.x level gets no proposal.
UPDATE "users"
SET "candidate_type" = (CASE WHEN "professional_experience" = 'student' THEN 'fresher' ELSE 'experienced' END)::"CandidateType"
WHERE "professional_experience" IS NOT NULL;
