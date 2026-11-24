-- CreateTable
CREATE TABLE "background_jobs" (
    "id" TEXT NOT NULL,
    "queue" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "data" JSONB NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'waiting',
    "run_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "attempts_made" INTEGER NOT NULL DEFAULT 0,
    "max_attempts" INTEGER NOT NULL DEFAULT 1,
    "backoff_type" TEXT NOT NULL DEFAULT 'exponential',
    "backoff_delay_ms" INTEGER NOT NULL DEFAULT 0,
    "stalled_count" INTEGER NOT NULL DEFAULT 0,
    "idempotency_key" TEXT,
    "locked_at" TIMESTAMP(3),
    "locked_by" TEXT,
    "last_error" TEXT,
    "finished_at" TIMESTAMP(3),
    "expires_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "background_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rate_counters" (
    "key" TEXT NOT NULL,
    "value" INTEGER NOT NULL DEFAULT 0,
    "expires_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "rate_counters_pkey" PRIMARY KEY ("key")
);

-- CreateIndex
CREATE INDEX "background_jobs_queue_status_run_at_idx" ON "background_jobs"("queue", "status", "run_at");

-- CreateIndex
CREATE INDEX "background_jobs_status_locked_at_idx" ON "background_jobs"("status", "locked_at");

-- CreateIndex
CREATE INDEX "background_jobs_expires_at_idx" ON "background_jobs"("expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "background_jobs_queue_idempotency_key_key" ON "background_jobs"("queue", "idempotency_key");

-- CreateIndex
CREATE INDEX "rate_counters_expires_at_idx" ON "rate_counters"("expires_at");
