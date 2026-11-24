import { Module, OnModuleInit, Logger } from "@nestjs/common";
import { InjectJobQueue, JobQueuesModule, type JobQueue } from "../../common/jobs";
import { ConfigService } from "@nestjs/config";
import { AdminActivityLogService } from "../admin/application/services/admin-activity-log.service";
import { IdentityModule } from "../identity";
import { NotificationsModule } from "../notifications";
import { AccountErasureService } from "./application/account-erasure.service";
import { DataExportService } from "./application/data-export.service";
import { DataRightsService } from "./application/data-rights.service";
import { ExportCollectorService } from "./application/export-collector.service";
import { RetentionService } from "./application/retention.service";
import { DATA_RIGHTS_QUEUE, JOB_SWEEP, SWEEP_EVERY_MS, SWEEP_SCHEDULER_ID, DataRightsJob } from "./application/data-rights.constants";
import { DataRightsProcessor } from "./infrastructure/data-rights.processor";
import { AdminDataRequestsController, DataRightsController } from "./presentation/data-rights.controller";

@Module({
  // AdminActivityLogService is provided here (it needs only Prisma) rather than importing AdminModule,
  // which imports this module for staff-initiated erasure.
  imports: [JobQueuesModule.register(DATA_RIGHTS_QUEUE), IdentityModule, NotificationsModule],
  controllers: [DataRightsController, AdminDataRequestsController],
  providers: [AdminActivityLogService, DataRightsService, DataExportService, AccountErasureService, ExportCollectorService, RetentionService, DataRightsProcessor],
  exports: [AccountErasureService],
})
export class DataRightsModule implements OnModuleInit {
  private readonly logger = new Logger(DataRightsModule.name);

  constructor(
    @InjectJobQueue(DATA_RIGHTS_QUEUE) private readonly queue: JobQueue<DataRightsJob>,
    private readonly config: ConfigService,
  ) {}

  // The hourly sweep (due erasures, expired exports, retention). Registering the same scheduler id
  // again just updates it, so every replica can do this (Redis off: an in-process timer, one instance per period). Tests switch it off (a sweep running in
  // the background would race the assertions) and call the services with a fake clock instead.
  async onModuleInit() {
    if (this.config.get<string>("NODE_ENV") === "test" && this.config.get<string>("DATA_RIGHTS_SCHEDULER") !== "on") return;
    try {
      await this.queue.schedule(SWEEP_SCHEDULER_ID, SWEEP_EVERY_MS, { name: JOB_SWEEP, data: {}, opts: { removeOnComplete: { count: 24 }, removeOnFail: { count: 24 } } });
    } catch (err) {
      this.logger.error(`The data-rights sweep could not be scheduled: ${(err as Error).message}`);
    }
  }
}
