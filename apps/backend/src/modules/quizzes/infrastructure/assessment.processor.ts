import { Logger } from "@nestjs/common";
import { OnWorkerEvent, Processor, WorkerHost } from "@nestjs/bullmq";
import { Job, UnrecoverableError } from "bullmq";
import { STALL_SETTINGS } from "../../notifications/infrastructure/queue/queue-config";
import { handleJobFailed, handleJobStalled, handleWorkerError } from "../../notifications/infrastructure/queue/queue-alerts";
import { ASSESSMENT_QUEUE, JOB_EXPIRY_REMINDERS } from "../application/assessment-expiry.constants";
import { CertificateExpiryService } from "../application/services/certificate-expiry.service";

@Processor(ASSESSMENT_QUEUE, { concurrency: 1, ...STALL_SETTINGS })
export class AssessmentProcessor extends WorkerHost {
  private readonly logger = new Logger(AssessmentProcessor.name);

  constructor(private readonly expiry: CertificateExpiryService) {
    super();
  }

  async process(job: Job) {
    if (job.name !== JOB_EXPIRY_REMINDERS) throw new UnrecoverableError(`Unknown assessment job ${job.name}`);
    return { reminders: await this.expiry.sendDueReminders(new Date()) };
  }

  @OnWorkerEvent("failed")
  onFailed(job: Job | undefined, error: Error) {
    handleJobFailed(this.logger, ASSESSMENT_QUEUE, job, error, { job: job?.name });
  }

  @OnWorkerEvent("stalled")
  onStalled(jobId: string) {
    handleJobStalled(this.logger, ASSESSMENT_QUEUE, jobId);
  }

  @OnWorkerEvent("error")
  onError(error: Error) {
    handleWorkerError(this.logger, ASSESSMENT_QUEUE, error);
  }
}
