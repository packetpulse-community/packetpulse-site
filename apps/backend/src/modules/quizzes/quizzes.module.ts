import { Logger, Module, OnModuleInit } from "@nestjs/common";
import { BullModule, InjectQueue } from "@nestjs/bullmq";
import { ConfigService } from "@nestjs/config";
import { Queue } from "bullmq";
import { NotificationsModule } from "../notifications";
import { AdminModule } from "../admin";
import { QuizzesController } from "./presentation/controllers/quizzes.controller";
import { QuizzesService } from "./application/services/quizzes.service";
import { QuizAttemptsService } from "./application/services/quiz-attempts.service";
import { CertificatesService } from "./application/services/certificates.service";
import { QuizExtraTimeService } from "./application/services/quiz-extra-time.service";
import { CertificateExpiryService } from "./application/services/certificate-expiry.service";
import { AssessmentProcessor } from "./infrastructure/assessment.processor";
import { ASSESSMENT_QUEUE, EXPIRY_CHECK_EVERY_MS, EXPIRY_SCHEDULER_ID, JOB_EXPIRY_REMINDERS } from "./application/assessment-expiry.constants";

@Module({
  imports: [NotificationsModule, AdminModule, BullModule.registerQueue({ name: ASSESSMENT_QUEUE })],
  controllers: [QuizzesController],
  providers: [QuizzesService, QuizAttemptsService, CertificatesService, QuizExtraTimeService, CertificateExpiryService, AssessmentProcessor],
})
export class QuizzesModule implements OnModuleInit {
  private readonly logger = new Logger(QuizzesModule.name);

  constructor(
    @InjectQueue(ASSESSMENT_QUEUE) private readonly queue: Queue,
    private readonly config: ConfigService,
  ) {}

  // The daily certificate-expiry check. Registering the same scheduler id again just updates it,
  // so every replica can do this. Tests switch it off and call the service with a fake clock.
  async onModuleInit() {
    if (this.config.get<string>("NODE_ENV") === "test" && this.config.get<string>("ASSESSMENT_SCHEDULER") !== "on") return;
    try {
      await this.queue.upsertJobScheduler(
        EXPIRY_SCHEDULER_ID,
        { every: EXPIRY_CHECK_EVERY_MS },
        { name: JOB_EXPIRY_REMINDERS, data: {}, opts: { removeOnComplete: { count: 7 }, removeOnFail: { count: 7 } } },
      );
    } catch (err) {
      this.logger.error(`The certificate-expiry check could not be scheduled: ${(err as Error).message}`);
    }
  }
}
