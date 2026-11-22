-- TASK-032 / PRD-017, PRD-018 / API-052 / DB-012: the assessment engine (Document 1 section 10.2).
-- Additive and safe for the live database: new enums, nullable or defaulted columns, one new table.
-- Existing quizzes keep their attempt cap and retake gap; the new rules are NULL for them
-- (attempt_window_days NULL = count attempts over all time, validity_months NULL = certificates do
-- not expire, questions_per_attempt NULL = every question is asked) until an Admin edits the quiz.
-- The Document 1 defaults (3 per 90 days, 7-day gap, 24 months) apply to NEW quizzes, from the API.
-- The only statement that touches existing rows is the duplicate clean-up below, which removes a
-- second answer row for the same question in the same attempt (a double submit) before the unique
-- index is created; it keeps the earliest row and cannot remove the only answer to a question.

DELETE FROM "quiz_attempt_answers" a
USING "quiz_attempt_answers" b
WHERE a."attempt_id" = b."attempt_id" AND a."question_id" = b."question_id" AND a."ctid" > b."ctid";

-- CreateEnum
CREATE TYPE "QuizLevel" AS ENUM ('beginner', 'intermediate', 'advanced');

-- CreateEnum
CREATE TYPE "QuizVisibility" AS ENUM ('listed', 'unlisted');

-- CreateEnum
CREATE TYPE "AssessmentVerificationOutcome" AS ENUM ('not_requested', 'pending_review', 'verified', 'declined');

-- AlterEnum
ALTER TYPE "NotificationType" ADD VALUE 'badge_expiry';

-- AlterEnum
ALTER TYPE "AdminActivityAction" ADD VALUE 'quiz_extra_time_granted';

-- AlterTable
ALTER TABLE "quizzes" ADD COLUMN     "attempt_window_days" INTEGER,
ADD COLUMN     "level" "QuizLevel",
ADD COLUMN     "questions_per_attempt" INTEGER,
ADD COLUMN     "validity_months" INTEGER,
ADD COLUMN     "version" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "visibility" "QuizVisibility" NOT NULL DEFAULT 'listed';

-- AlterTable
ALTER TABLE "quiz_questions" ADD COLUMN     "topic" TEXT;

-- AlterTable
ALTER TABLE "quiz_attempts" ADD COLUMN     "extra_seconds" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "honesty_accepted_at" TIMESTAMP(3),
ADD COLUMN     "honesty_version" TEXT,
ADD COLUMN     "level" "QuizLevel",
ADD COLUMN     "question_ids" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "quiz_version" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "topic_scores" JSONB,
ADD COLUMN     "verification_outcome" "AssessmentVerificationOutcome" NOT NULL DEFAULT 'not_requested',
ADD COLUMN     "weak_topics" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "quiz_attempt_answers" ADD COLUMN     "flagged" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "revision" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- AlterTable
ALTER TABLE "certificates" ADD COLUMN     "expires_at" TIMESTAMP(3),
ADD COLUMN     "expiry_reminder_sent_at" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "quiz_extra_time_grants" (
    "id" TEXT NOT NULL,
    "quiz_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "granted_by_id" TEXT,
    "extra_seconds" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "attempt_id" TEXT,

    CONSTRAINT "quiz_extra_time_grants_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "quiz_extra_time_grants_quiz_id_user_id_attempt_id_idx" ON "quiz_extra_time_grants"("quiz_id", "user_id", "attempt_id");

-- CreateIndex
CREATE UNIQUE INDEX "quiz_attempt_answers_attempt_id_question_id_key" ON "quiz_attempt_answers"("attempt_id", "question_id");

-- CreateIndex
CREATE INDEX "certificates_expires_at_idx" ON "certificates"("expires_at");

-- AddForeignKey
ALTER TABLE "quiz_extra_time_grants" ADD CONSTRAINT "quiz_extra_time_grants_quiz_id_fkey" FOREIGN KEY ("quiz_id") REFERENCES "quizzes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quiz_extra_time_grants" ADD CONSTRAINT "quiz_extra_time_grants_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quiz_extra_time_grants" ADD CONSTRAINT "quiz_extra_time_grants_granted_by_id_fkey" FOREIGN KEY ("granted_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quiz_extra_time_grants" ADD CONSTRAINT "quiz_extra_time_grants_attempt_id_fkey" FOREIGN KEY ("attempt_id") REFERENCES "quiz_attempts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

