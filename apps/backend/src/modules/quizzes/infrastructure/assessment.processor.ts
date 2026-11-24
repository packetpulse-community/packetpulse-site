import { Logger } from "@nestjs/common";
import { UnrecoverableError } from "bullmq";
import { JobProcessor, type JobHandler, type QueuedJob } from "../../../common/jobs";
import { STALL_SETTINGS } from "../../notifications/infrastructure/queue/queue-config";
import { handleJobFailed, handleJobStalled, handleWorkerError } from "../../notifications/infrastructure/queue/queue-alerts";
import { ASSESSMENT_QUEUE, JOB_EXPIRY_REMINDERS } from "../application/assessment-expiry.constants";
import { CertificateExpiryService } from "../application/services/certificate-expiry.service";

@JobProcessor(ASSESSMENT_QUEUE, { concurrency: 1, ...STALL_SETTINGS })
export class AssessmentProcessor implements JobHandler {
  private readonly logger = new Logger(AssessmentProcessor.name);

  constructor(private readonly expiry: CertificateExpiryService) {
  }

  async process(job: QueuedJob) {
    if (job.name !== JOB_EXPIRY_REMINDERS) throw new UnrecoverableError(`Unknown assessment job ${job.name}`);
    return { reminders: await this.expiry.sendDueReminders(new Date()) };
  }

  onFailed(job: QueuedJob | undefined, error: Error) {
    handleJobFailed(this.logger, ASSESSMENT_QUEUE, job, error, { job: job?.name });
  }

  onStalled(jobId: string) {
    handleJobStalled(this.logger, ASSESSMENT_QUEUE, jobId);
  }

  onError(error: Error) {
    handleWorkerError(this.logger, ASSESSMENT_QUEUE, error);
  }
}
